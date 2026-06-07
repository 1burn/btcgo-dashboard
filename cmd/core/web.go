package core

import (
	"bufio"
	"btcgo/cmd/utils"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"net/http"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"sort"
	"strings"
	"sync/atomic"
	"time"
)

// Representa uma chave encontrada estruturada
type FoundKey struct {
	Date       string `json:"date"`
	PrivateKey string `json:"privateKey"`
	Wif        string `json:"wif"`
	Wallet     string `json:"wallet"`
}

// Configuração para iniciar a busca
type StartRequest struct {
	CPUs          int     `json:"cpus"`
	RangeNumber   int     `json:"rangeNumber"`
	Mode          int     `json:"mode"`
	StartPercent  float64 `json:"startPercent"`
	UseDb         int     `json:"useDb"`
	NumRecsRandom int     `json:"numRecsRandom"`
	UseGPU        bool    `json:"useGPU"`
	GPUBlocks     int     `json:"gpuBlocks"`
	GPUBlockSize  int     `json:"gpuBlockSize"`
	GPUStreams    int     `json:"gpuStreams"`
}

// Info de Range
type RangeInfo struct {
	ID     int    `json:"id"`
	Min    string `json:"min"`
	Max    string `json:"max"`
	Status int    `json:"status"`
}

// Info de Carteira
type WalletInfo struct {
	ID      int    `json:"id"`
	Address string `json:"address"`
}

// Inicia o servidor HTTP para a plataforma Web
func StartWebServer(version string, port int) {
	// Inicializar a estrutura do App global
	App = appInit()
	err := App.loadData()
	if err != nil {
		log.Fatalf("Erro ao carregar dados do app: %v\n", err)
	}

	// Carregar configurações de alertas
	if err := LoadAlertConfig(); err != nil {
		log.Printf("Aviso: erro ao carregar configurações de alertas: %v\n", err)
	}

	// Carregar configurações de cluster
	if err := LoadClusterConfig(); err != nil {
		log.Printf("Aviso: erro ao carregar configurações de cluster: %v\n", err)
	}

	// Adicionar as rotas HTTP (Padrão Go 1.22 com suporte a métodos)
	mux := http.NewServeMux()

	// Endpoints da API
	mux.HandleFunc("GET /api/ranges", getRangesHandler)
	mux.HandleFunc("GET /api/wallets", getWalletsHandler)
	mux.HandleFunc("POST /api/wallets", addWalletHandler)
	mux.HandleFunc("DELETE /api/wallets", deleteWalletHandler)
	mux.HandleFunc("GET /api/status", getStatusHandler)
	mux.HandleFunc("POST /api/start", startSearchHandler)
	mux.HandleFunc("POST /api/stop", stopSearchHandler)
	mux.HandleFunc("GET /api/results", getResultsHandler)
	mux.HandleFunc("POST /api/results/clear", clearResultsHandler)
	mux.HandleFunc("GET /api/stream", streamStatsHandler)
	mux.HandleFunc("GET /api/alerts", getAlertsHandler)
	mux.HandleFunc("POST /api/alerts", saveAlertsHandler)
	mux.HandleFunc("POST /api/alerts/test", testAlertsHandler)
	mux.HandleFunc("GET /api/download", downloadKeysHandler)
	mux.HandleFunc("GET /api/database/stats", getDatabaseStatsHandler)
	mux.HandleFunc("POST /api/database/compact", compactDatabaseHandler)
	mux.HandleFunc("POST /api/database/clear", clearDatabaseHandler)
	mux.HandleFunc("GET /api/cluster/config", getClusterConfigHandler)
	mux.HandleFunc("POST /api/cluster/config", saveClusterConfigHandler)
	mux.HandleFunc("GET /api/cluster/workers", getClusterWorkersHandler)
	mux.HandleFunc("POST /api/cluster/report", reportClusterWorkerHandler)

	// Servir arquivos estáticos da pasta web/dist (SPA)
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	distPath := filepath.Join(rootDir, "web", "dist")
	
	// Middleware para habilitar CORS (útil para desenvolvimento com Vite em porta separada)
	corsMux := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS, PUT, DELETE")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		
		// Se a requisição não for de API e o arquivo estático correspondente não existir,
		// serve o index.html da pasta dist para suportar roteamento SPA.
		if !strings.HasPrefix(r.URL.Path, "/api/") {
			filePath := filepath.Join(distPath, r.URL.Path)
			fi, err := os.Stat(filePath)
			if os.IsNotExist(err) || fi.IsDir() {
				http.ServeFile(w, r, filepath.Join(distPath, "index.html"))
				return
			}
		}
		
		mux.ServeHTTP(w, r)
	})

	// Servir pasta estática
	mux.Handle("/", http.FileServer(http.Dir(distPath)))

	url := fmt.Sprintf("http://localhost:%d", port)
	log.Printf("Iniciando servidor web em %s ...\n", url)

	// Abrir navegador automaticamente
	go func() {
		time.Sleep(500 * time.Millisecond)
		openBrowser(url)
	}()

	server := &http.Server{
		Addr:    fmt.Sprintf(":%d", port),
		Handler: corsMux,
	}

	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("Erro no servidor HTTP: %v\n", err)
	}
}

// Handler para listar os Ranges
func getRangesHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	var list []RangeInfo
	for id, rg := range App.Ranges.DataRanges {
		list = append(list, RangeInfo{
			ID:     id,
			Min:    rg.Min,
			Max:    rg.Max,
			Status: rg.Status,
		})
	}
	
	// Ordenar pelo ID
	sort.Slice(list, func(i, j int) bool {
		return list[i].ID < list[j].ID
	})

	json.NewEncoder(w).Encode(list)
}

// Handler para listar as Carteiras
func getWalletsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	var list []WalletInfo
	for idx, addr := range App.Wallets.DataWalletID {
		list = append(list, WalletInfo{
			ID:      idx + 1, // 1-indexed para alinhar com ID do range
			Address: addr,
		})
	}

	// Ordenar pelo ID
	sort.Slice(list, func(i, j int) bool {
		return list[i].ID < list[j].ID
	})

	json.NewEncoder(w).Encode(list)
}

// Handler para obter o status atual
func getStatusHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	status := "idle"
	var keysChecked float64 = 0
	var keysPerSec float64 = 0
	var currentKey string = ""
	elapsedTime := 0.0

	if App.GPUActive {
		status = "running"
		keysChecked = App.GPUKeysChecked
		keysPerSec = App.GPUSpeed
		currentKey = App.GPUCurrentKey
		elapsedTime = time.Since(App.GPUSearchStartTime).Seconds()
	} else if App.Workers != nil && App.Workers.IsStarted {
		status = "running"
		keysChecked = App.Keys.GetTotalKeys()
		elapsedTime = time.Since(App.Ticker.StartTime).Seconds()
		if elapsedTime > 0 {
			keysPerSec = keysChecked / elapsedTime
		}
		currentKey = fmt.Sprintf("%064x", App.Keys.GetLastKey())
	}

	foundKeys, _ := getFoundKeysList()

	response := map[string]interface{}{
		"status":              status,
		"cpus":                App.MaxWorkers,
		"rangeNumber":         App.RangeNumber,
		"modo":                App.Modo,
		"keysChecked":         keysChecked,
		"keysPerSec":          keysPerSec,
		"currentKey":          currentKey,
		"elapsedTime":         elapsedTime,
		"foundKeysCount":      len(foundKeys),
		"maxCpus":             runtime.NumCPU(),
		"gpuAvailable":        DetectGPUBinary(),
		"useGPU":              App.GPUActive,
		"progress":            getSearchProgress(),
		"dbKeysCount":         atomic.LoadInt64(&App.DBCachedKeysCount),
		"dbSize":              getDBFolderSize(),
		"clusterMode":         CurrentClusterConfig.Mode,
		"clusterWorkersCount": len(GetActiveWorkers()),
	}

	json.NewEncoder(w).Encode(response)
}

// Handler para iniciar a busca
func startSearchHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	var req StartRequest
	err := json.NewDecoder(r.Body).Decode(&req)
	if err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Corpo da requisição inválido"})
		return
	}

	// Validações básicas
	maxCpus := runtime.NumCPU()
	if req.CPUs < 1 || req.CPUs > maxCpus {
		req.CPUs = maxCpus
	}
	if req.RangeNumber < 1 || req.RangeNumber > App.Ranges.Count() {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "ID de range inválido"})
		return
	}
	if req.Mode < 1 || req.Mode > 3 {
		req.Mode = 3 // default para random
	}

	if req.UseGPU {
		if !DetectGPUBinary() {
			w.WriteHeader(http.StatusBadRequest)
			json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Executável da GPU (cacachavecuda.exe) não encontrado"})
			return
		}
		// Usar padrões caso não informados
		if req.GPUBlocks <= 0 {
			req.GPUBlocks = 4096
		}
		if req.GPUBlockSize <= 0 {
			req.GPUBlockSize = 256
		}
		if req.GPUStreams <= 0 {
			req.GPUStreams = 8
		}
		err = App.StartGPUSearch(req.RangeNumber, req.Mode, req.StartPercent, req.NumRecsRandom, req.GPUBlocks, req.GPUBlockSize, req.GPUStreams)
	} else {
		err = App.StartSearch(req.CPUs, req.RangeNumber, req.Mode, req.StartPercent, req.UseDb, req.NumRecsRandom)
	}

	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}

	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

// Handler para parar a busca
func stopSearchHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	if App.GPUActive {
		App.StopGPUSearch()
	} else {
		App.StopSearch()
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

// Handler para obter a lista de chaves encontradas
func getResultsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	list, err := getFoundKeysList()
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}

	json.NewEncoder(w).Encode(list)
}

// Handler para limpar a lista de chaves encontradas (apaga o arquivo)
func clearResultsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")

	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	filePath := filepath.Join(rootDir, "chaves_encontradas.txt")
	
	// Apagar o arquivo
	_ = os.Remove(filePath)

	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

// Handler para streaming via Server-Sent Events (SSE)
func streamStatsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")

	ticker := time.NewTicker(1 * time.Second)
	defer ticker.Stop()

	for {
		select {
		case <-r.Context().Done():
			return
		case <-ticker.C:
			status := "idle"
			var keysChecked float64 = 0
			var keysPerSec float64 = 0
			var currentKey string = ""
			elapsedTime := 0.0

			if App.GPUActive {
				status = "running"
				keysChecked = App.GPUKeysChecked
				keysPerSec = App.GPUSpeed
				currentKey = App.GPUCurrentKey
				elapsedTime = time.Since(App.GPUSearchStartTime).Seconds()
			} else if App.Workers != nil && App.Workers.IsStarted {
				status = "running"
				keysChecked = App.Keys.GetTotalKeys()
				elapsedTime = time.Since(App.Ticker.StartTime).Seconds()
				if elapsedTime > 0 {
					keysPerSec = keysChecked / elapsedTime
				}
				currentKey = fmt.Sprintf("%064x", App.Keys.GetLastKey())
			}

			foundKeys, _ := getFoundKeysList()

			data := map[string]interface{}{
				"status":              status,
				"cpus":                App.MaxWorkers,
				"rangeNumber":         App.RangeNumber,
				"modo":                App.Modo,
				"keysChecked":         keysChecked,
				"keysPerSec":          keysPerSec,
				"currentKey":          currentKey,
				"elapsedTime":         elapsedTime,
				"foundKeysCount":      len(foundKeys),
				"gpuAvailable":        DetectGPUBinary(),
				"useGPU":              App.GPUActive,
				"progress":            getSearchProgress(),
				"dbKeysCount":         atomic.LoadInt64(&App.DBCachedKeysCount),
				"dbSize":              getDBFolderSize(),
				"clusterMode":         CurrentClusterConfig.Mode,
				"clusterWorkersCount": len(GetActiveWorkers()),
			}

			jsonData, _ := json.Marshal(data)
			fmt.Fprintf(w, "data: %s\n\n", jsonData)
			
			if f, ok := w.(http.Flusher); ok {
				f.Flush()
			}
		}
	}
}

// Helper para ler e processar o arquivo chaves_encontradas.txt
func getFoundKeysList() ([]FoundKey, error) {
	rootDir, err := utils.GetPath()
	if err != nil {
		return nil, err
	}
	filePath := filepath.Join(rootDir, "chaves_encontradas.txt")
	file, err := os.Open(filePath)
	if err != nil {
		if os.IsNotExist(err) {
			return []FoundKey{}, nil // Retorna array vazio se não existir
		}
		return nil, err
	}
	defer file.Close()

	var keys []FoundKey
	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := scanner.Text()
		parts := strings.Split(line, "|")
		if len(parts) >= 4 {
			dateVal := strings.TrimSpace(strings.TrimPrefix(parts[0], "Data/Hora:"))
			keyVal := strings.TrimSpace(strings.TrimPrefix(parts[1], "Chave privada:"))
			wifVal := strings.TrimSpace(strings.TrimPrefix(parts[2], "WIF:"))
			walletVal := strings.TrimSpace(strings.TrimPrefix(parts[3], "Wallet:"))
			keys = append(keys, FoundKey{
				Date:       dateVal,
				PrivateKey: keyVal,
				Wif:        wifVal,
				Wallet:     walletVal,
			})
		}
	}
	
	// Inverter a ordem para mostrar as mais recentes primeiro
	for i, j := 0, len(keys)-1; i < j; i, j = i+1, j-1 {
		keys[i], keys[j] = keys[j], keys[i]
	}

	return keys, scanner.Err()
}

// Helper para abrir o navegador
func openBrowser(url string) {
	var err error
	switch runtime.GOOS {
	case "linux":
		err = exec.Command("xdg-open", url).Start()
	case "windows":
		err = exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
	case "darwin":
		err = exec.Command("open", url).Start()
	default:
		err = fmt.Errorf("plataforma não suportada")
	}
	if err != nil {
		log.Println("Não foi possível abrir o navegador automaticamente:", err)
	}
}

// Handler para ler as configurações de alertas
func getAlertsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	// Ofuscar o token do Telegram por segurança se preenchido
	token := CurrentAlertConfig.TelegramToken
	if len(token) > 6 {
		token = token[:3] + "..." + token[len(token)-3:]
	}
	
	response := map[string]interface{}{
		"telegramEnabled":   CurrentAlertConfig.TelegramEnabled,
		"telegramToken":     token,
		"telegramChatId":    CurrentAlertConfig.TelegramChatID,
		"discordEnabled":    CurrentAlertConfig.DiscordEnabled,
		"discordWebhookUrl": CurrentAlertConfig.DiscordWebhookURL,
	}
	json.NewEncoder(w).Encode(response)
}

// Handler para salvar as configurações de alertas
func saveAlertsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	var req AlertConfig
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Corpo inválido"})
		return
	}
	
	// Se o token vier com "...", mantemos o antigo token
	if strings.Contains(req.TelegramToken, "...") {
		req.TelegramToken = CurrentAlertConfig.TelegramToken
	}
	
	CurrentAlertConfig = req
	if err := SaveAlertConfig(); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

// Handler para enviar alerta de teste
func testAlertsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	var req AlertConfig
	if err := json.NewDecoder(r.Body).Decode(&req); err == nil {
		// Se o token vier com "...", mantemos o antigo token para o teste
		if strings.Contains(req.TelegramToken, "...") {
			req.TelegramToken = CurrentAlertConfig.TelegramToken
		}
		
		// Criar uma config temporária para teste
		tempConfig := CurrentAlertConfig
		CurrentAlertConfig = req
		
		SendKeyNotification("Teste de Alerta (Carteira Puzzle)", "0000000000000000000000000000000000000000000000000000000000000001", "5HpHagT65TZzG1PH3CSu63k8DbpvD8s5ip4nEB3kEsreAnchuDf", time.Now().Format("02-01-2006 15:04:05"))
		
		// Restaurar config anterior
		CurrentAlertConfig = tempConfig
	} else {
		// Usar a config atual se falhar
		SendKeyNotification("Teste de Alerta (Carteira Puzzle)", "0000000000000000000000000000000000000000000000000000000000000001", "5HpHagT65TZzG1PH3CSu63k8DbpvD8s5ip4nEB3kEsreAnchuDf", time.Now().Format("02-01-2006 15:04:05"))
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

// Handler para baixar o arquivo chaves_encontradas.txt
func downloadKeysHandler(w http.ResponseWriter, r *http.Request) {
	rootDir, err := utils.GetPath()
	if err != nil {
		http.Error(w, "Erro ao obter caminho", http.StatusInternalServerError)
		return
	}
	filePath := filepath.Join(rootDir, "chaves_encontradas.txt")
	
	// Verificar se arquivo existe
	if _, err := os.Stat(filePath); os.IsNotExist(err) {
		http.Error(w, "Nenhuma chave foi encontrada ainda, arquivo inexistente", http.StatusNotFound)
		return
	}
	
	w.Header().Set("Content-Disposition", "attachment; filename=chaves_encontradas.txt")
	w.Header().Set("Content-Type", "text/plain")
	http.ServeFile(w, r, filePath)
}

// progress calculation helper
func getSearchProgress() float64 {
	if App.RangeNumber <= 0 {
		return 0
	}
	
	minStr, _ := App.Ranges.GetMin(App.RangeNumber)
	maxStr, _ := App.Ranges.GetMax(App.RangeNumber)
	
	minInt := new(big.Int)
	maxInt := new(big.Int)
	minInt.SetString(strings.TrimPrefix(minStr, "0x"), 16)
	maxInt.SetString(strings.TrimPrefix(maxStr, "0x"), 16)
	
	rangeSize := new(big.Int).Sub(maxInt, minInt)
	if rangeSize.Sign() <= 0 {
		return 0
	}
	
	var currentKey string
	var keysChecked float64
	var mode int = App.Modo
	
	if App.GPUActive {
		currentKey = App.GPUCurrentKey
		keysChecked = App.GPUKeysChecked
	} else if App.Workers != nil && App.Workers.IsStarted {
		currentKey = fmt.Sprintf("%064x", App.Keys.GetLastKey())
		keysChecked = App.Keys.GetTotalKeys()
	} else {
		// Se não está rodando, podemos carregar a última chave sequencial salva
		lastSaved, err := App.LastKey.GetLastKey(fmt.Sprintf("%d", App.RangeNumber))
		if err == nil && lastSaved != "" {
			currentKey = lastSaved
		} else {
			return 0
		}
	}
	
	if mode == 3 { // Random
		// progress = (keysChecked / rangeSize) * 100
		checkedInt := new(big.Int).SetUint64(uint64(keysChecked))
		if checkedInt.Sign() == 0 {
			return 0
		}
		mul := new(big.Int).Mul(checkedInt, big.NewInt(100000000)) // 8 casas de precisão
		div := new(big.Int).Div(mul, rangeSize)
		return float64(div.Int64()) / 1000000.0
	} else { // Sequencial or Inicio
		if currentKey == "" {
			return 0
		}
		currInt := new(big.Int)
		currInt.SetString(strings.TrimPrefix(currentKey, "0x"), 16)
		
		offset := new(big.Int).Sub(currInt, minInt)
		if offset.Sign() <= 0 {
			return 0
		}
		mul := new(big.Int).Mul(offset, big.NewInt(100000000)) // 8 casas de precisão
		div := new(big.Int).Div(mul, rangeSize)
		
		progressVal := float64(div.Int64()) / 1000000.0
		if progressVal > 100 {
			return 100
		}
		return progressVal
	}
}

// Request structure to add/remove a wallet
type WalletRequest struct {
	Address string `json:"address"`
}

func addWalletHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	var req WalletRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Address == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Endereço inválido"})
		return
	}
	
	err := App.Wallets.AddWallet(req.Address)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

func deleteWalletHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	var req WalletRequest
	
	// Tentar decodificar do body
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil || req.Address == "" {
		// Se falhar no body, ler do query param
		req.Address = r.URL.Query().Get("address")
	}
	
	if req.Address == "" {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Endereço inválido"})
		return
	}
	
	err := App.Wallets.DeleteWallet(req.Address)
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

func getDBFolderSize() int64 {
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	dbPath := filepath.Join(rootDir, "db")
	var size int64 = 0
	filepath.Walk(dbPath, func(_ string, info os.FileInfo, err error) error {
		if err == nil && !info.IsDir() {
			size += info.Size()
		}
		return nil
	})
	return size
}

func getDatabaseStatsHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	response := map[string]interface{}{
		"size":   getDBFolderSize(),
		"keys":   atomic.LoadInt64(&App.DBCachedKeysCount),
		"db":     App.Carteira,
		"active": App.DB.isStart,
	}
	json.NewEncoder(w).Encode(response)
}

func compactDatabaseHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	if App.DB.isStart {
		go App.DB.Compact()
	}
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

func clearDatabaseHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	
	// Parar buscas
	if App.GPUActive {
		App.StopGPUSearch()
	} else {
		App.StopSearch()
	}
	
	// Fechar conexões e apagar
	App.DB.Stop()
	err := App.DB.Remove(App.Carteira)
	atomic.StoreInt64(&App.DBCachedKeysCount, 0)
	
	if err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	
	// Recriar DB vazia se a carteira for válida
	if App.Carteira != "" {
		App.DB.Start(App.Carteira)
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

func getClusterConfigHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(CurrentClusterConfig)
}

func saveClusterConfigHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	var req ClusterConfig
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Corpo inválido"})
		return
	}
	
	CurrentClusterConfig = req
	if err := SaveClusterConfig(); err != nil {
		w.WriteHeader(http.StatusInternalServerError)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": err.Error()})
		return
	}
	
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}

func getClusterWorkersHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(GetActiveWorkers())
}

func reportClusterWorkerHandler(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	var req WorkerReport
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]interface{}{"success": false, "error": "Corpo inválido"})
		return
	}
	
	RegisterWorkerReport(req)
	json.NewEncoder(w).Encode(map[string]interface{}{"success": true})
}
