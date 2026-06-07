package core

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"sync"
	"time"
	"btcgo/cmd/utils"
)

type WorkerReport struct {
	Name        string    `json:"name"`
	Speed       float64   `json:"speed"`
	KeysChecked float64   `json:"keysChecked"`
	CurrentKey  string    `json:"currentKey"`
	Hardware    string    `json:"hardware"`
	Status      string    `json:"status"`
	LastReport  time.Time `json:"lastReport"`
}

type ClusterConfig struct {
	Mode       int    `json:"mode"`       // 0: Solo (Disabled), 1: Master, 2: Worker
	MasterURL  string `json:"masterUrl"`  // URL do Master (ex: http://192.168.1.100:8080)
	WorkerName string `json:"workerName"` // Nome identificador da máquina
}

var (
	CurrentClusterConfig ClusterConfig
	ActiveWorkers        = make(map[string]WorkerReport)
	workersMutex         sync.Mutex
)

// LoadClusterConfig carrega as configurações do cluster
func LoadClusterConfig() error {
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	configPath := filepath.Join(rootDir, "data", "cluster.json")
	file, err := os.Open(configPath)
	if err != nil {
		if os.IsNotExist(err) {
			// Salva configuração vazia
			hostname, _ := os.Hostname()
			if hostname == "" {
				hostname = "btcgo-node"
			}
			CurrentClusterConfig = ClusterConfig{
				Mode:       0,
				MasterURL:  "",
				WorkerName: hostname,
			}
			return SaveClusterConfig()
		}
		return err
	}
	defer file.Close()
	return json.NewDecoder(file).Decode(&CurrentClusterConfig)
}

// SaveClusterConfig grava as configurações de cluster
func SaveClusterConfig() error {
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	configPath := filepath.Join(rootDir, "data", "cluster.json")
	os.MkdirAll(filepath.Dir(configPath), 0755)
	
	file, err := os.Create(configPath)
	if err != nil {
		return err
	}
	defer file.Close()
	
	encoder := json.NewEncoder(file)
	encoder.SetIndent("", "  ")
	return encoder.Encode(&CurrentClusterConfig)
}

// RegisterWorkerReport registra um worker report
func RegisterWorkerReport(report WorkerReport) {
	workersMutex.Lock()
	defer workersMutex.Unlock()
	
	report.LastReport = time.Now()
	ActiveWorkers[report.Name] = report
}

// GetActiveWorkers retorna a lista de workers ativos
func GetActiveWorkers() []WorkerReport {
	workersMutex.Lock()
	defer workersMutex.Unlock()
	
	var list []WorkerReport
	for _, w := range ActiveWorkers {
		if time.Since(w.LastReport) <= 15*time.Second {
			list = append(list, w)
		}
	}
	return list
}

// CleanupInactiveWorkers remove workers offline
func CleanupInactiveWorkers() {
	workersMutex.Lock()
	defer workersMutex.Unlock()
	
	for name, w := range ActiveWorkers {
		if time.Since(w.LastReport) > 15*time.Second {
			delete(ActiveWorkers, name)
		}
	}
}

// StartClusterReporter inicia as rotinas de cluster dependendo do modo
func StartClusterReporter(ctx context.Context) {
	// Goroutine de limpeza do Master (roda a cada 5 segundos)
	go func() {
		ticker := time.NewTicker(5 * time.Second)
		defer ticker.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if CurrentClusterConfig.Mode == 1 {
					CleanupInactiveWorkers()
				}
			}
		}
	}()

	// Goroutine de reporte do Worker (roda a cada 3 segundos)
	go func() {
		ticker := time.NewTicker(3 * time.Second)
		defer ticker.Stop()
		
		for {
			select {
			case <-ctx.Done():
				return
			case <-ticker.C:
				if CurrentClusterConfig.Mode == 2 && CurrentClusterConfig.MasterURL != "" {
					sendWorkerReport()
				}
			}
		}
	}()
}

func sendWorkerReport() {
	statusStr := "idle"
	var keysChecked float64 = 0
	var keysPerSec float64 = 0
	var currentKey string = ""
	hardware := "CPU"
	
	if App.GPUActive {
		statusStr = "running"
		keysChecked = App.GPUKeysChecked
		keysPerSec = App.GPUSpeed
		currentKey = App.GPUCurrentKey
		hardware = "GPU (CUDA)"
	} else if App.Workers != nil && App.Workers.IsStarted {
		statusStr = "running"
		keysChecked = App.Keys.GetTotalKeys()
		elapsedTime := time.Since(App.Ticker.StartTime).Seconds()
		if elapsedTime > 0 {
			keysPerSec = keysChecked / elapsedTime
		}
		currentKey = fmt.Sprintf("%064x", App.Keys.GetLastKey())
		hardware = "CPU"
	}
	
	report := WorkerReport{
		Name:        CurrentClusterConfig.WorkerName,
		Speed:       keysPerSec,
		KeysChecked: keysChecked,
		CurrentKey:  currentKey,
		Hardware:    hardware,
		Status:      statusStr,
	}
	
	jsonPayload, err := json.Marshal(report)
	if err != nil {
		return
	}
	
	url := CurrentClusterConfig.MasterURL + "/api/cluster/report"
	client := &http.Client{Timeout: 2 * time.Second}
	resp, err := client.Post(url, "application/json", bytes.NewBuffer(jsonPayload))
	if err == nil {
		resp.Body.Close()
	}
}
