package core

import (
	"bufio"
	"context"
	"fmt"
	"math/big"
	"math/rand/v2"
	"os"
	"os/exec"
	"path/filepath"
	"runtime"
	"strings"
	"time"
	"btcgo/cmd/utils"
)

// DetectGPUBinary verifica se cacachavecuda está presente na pasta raiz
func DetectGPUBinary() bool {
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	binaryName := "cacachavecuda.exe"
	if runtime.GOOS != "windows" {
		binaryName = "cacachavecuda"
	}
	path := filepath.Join(rootDir, binaryName)
	_, err = os.Stat(path)
	return err == nil
}

// Custom split function to split input by carriage return (\r) or line feed (\n)
func splitByCRLF(data []byte, atEOF bool) (advance int, token []byte, err error) {
	if atEOF && len(data) == 0 {
		return 0, nil, nil
	}
	for i := 0; i < len(data); i++ {
		if data[i] == '\r' || data[i] == '\n' {
			// Found separator
			advance := i + 1
			// Skip consecutive separators to avoid empty tokens
			if i+1 < len(data) && (data[i+1] == '\r' || data[i+1] == '\n') {
				advance++
			}
			return advance, data[0:i], nil
		}
	}
	if atEOF {
		return len(data), data, nil
	}
	return 0, nil, nil
}

// StartGPUSearch inicia o minerador GPU como subprocesso com configurações avançadas
func (a *AppStruct) StartGPUSearch(rangeNumber int, mode int, startPercent float64, numRecsRandom int, blocks int, blockSize int, streams int) error {
	if a.GPUActive {
		return fmt.Errorf("busca por GPU já está em execução")
	}

	rootDir, err := utils.GetPath()
	if err != nil {
		return fmt.Errorf("erro ao obter o caminho do executável")
	}

	binaryName := "cacachavecuda.exe"
	if runtime.GOOS != "windows" {
		binaryName = "cacachavecuda"
	}
	binaryPath := filepath.Join(rootDir, binaryName)

	// Configurar a carteira alvo
	a.RangeNumber = rangeNumber
	a.Carteira = fmt.Sprintf("%d", rangeNumber)
	a.Wallets.SetFindWallet(rangeNumber)
	a.Modo = mode
	a.StartPosPercent = startPercent

	// Obter chave privada inicial
	startKeyHex := a.GetGPUStartKey(rangeNumber, mode, startPercent)
	startKeyInt := new(big.Int)
	startKeyInt.SetString(startKeyHex, 16)

	// Configurar estado
	a.GPUActive = true
	a.GPUSpeed = 0
	a.GPUKeysChecked = 0
	a.GPUCurrentKey = startKeyHex
	a.GPUSearchStartTime = time.Now()

	// Iniciar canais e gerenciador de resultados
	a.Ctx, a.GPUCancel = context.WithCancel(context.Background())
	a.ResultChannel = make(chan *utils.ResultDataStruct, 1)
	a.Results = utils.NewResults(a.Ctx, a.ResultChannel, filepath.Join(rootDir, "chaves_encontradas.txt"))
	a.Results.OnResultFound = a.handleResultFound
	a.Results.Start()

	// Preparar comando com configurações avançadas
	cmd := exec.CommandContext(a.Ctx, binaryPath, 
		"-private", startKeyHex,
		"-grid", fmt.Sprintf("%d", blocks),
		"-block", fmt.Sprintf("%d", blockSize),
		"-streams", fmt.Sprintf("%d", streams),
	)
	a.GPUCmd = cmd

	// Capturar stdout do subprocesso
	stdout, err := cmd.StdoutPipe()
	if err != nil {
		a.GPUActive = false
		a.Results.Stop()
		return fmt.Errorf("erro ao obter pipe de saída da GPU: %v", err)
	}

	// Iniciar processo
	if err := cmd.Start(); err != nil {
		a.GPUActive = false
		a.Results.Stop()
		return fmt.Errorf("erro ao iniciar binário GPU: %v", err)
	}

	// Goroutine para monitorar stdout
	go func() {
		scanner := bufio.NewScanner(stdout)
		scanner.Split(splitByCRLF)

		for scanner.Scan() {
			line := scanner.Text()
			line = strings.TrimSpace(line)
			if line == "" {
				continue
			}

			// Parsear velocidade e progresso
			if strings.Contains(line, "Velocidade:") && strings.Contains(line, "Total processado:") {
				parts := strings.Split(line, "|")
				if len(parts) >= 2 {
					// Parse velocidade
					speedPart := strings.TrimSpace(strings.TrimPrefix(parts[0], "Velocidade:"))
					var speedVal float64
					var unit string
					n, _ := fmt.Sscanf(speedPart, "%f %s", &speedVal, &unit)
					if n >= 1 {
						if strings.Contains(unit, "G") {
							speedVal *= 1e9
						} else if strings.Contains(unit, "M") {
							speedVal *= 1e6
						} else if strings.Contains(unit, "K") || strings.Contains(unit, "k") {
							speedVal *= 1e3
						}
						a.GPUSpeed = speedVal
					}

					// Parse chaves processadas
					totalPart := strings.TrimSpace(strings.TrimPrefix(parts[1], "Total processado:"))
					var totalVal int64
					n, _ = fmt.Sscanf(totalPart, "%d", &totalVal)
					if n >= 1 {
						a.GPUKeysChecked = float64(totalVal)
						// Calcular chave atual
						currKeyInt := new(big.Int).Add(startKeyInt, big.NewInt(totalVal))
						a.GPUCurrentKey = fmt.Sprintf("%064x", currKeyInt)
					}
				}
			} else if strings.Contains(line, "Chave encontrada:") {
				// Chave localizada!
				hexKey := strings.TrimSpace(strings.TrimPrefix(line, "Chave encontrada:"))
				if len(hexKey) == 64 {
					privKeyInt := new(big.Int)
					privKeyInt.SetString(hexKey, 16)
					wif := utils.GenerateWif(privKeyInt)
					walletAddr := a.Wallets.SearchingWallets
					if walletAddr == "" {
						walletAddr = "Desconhecida"
					}

					// Enviar resultado para o escritor
					result := &utils.ResultDataStruct{
						Wallet:   walletAddr,
						Key:      privKeyInt,
						Wif:      wif,
						HoraData: time.Now().Format("02-01-2006 15:04:05"),
					}
					select {
					case a.ResultChannel <- result:
					default:
						// gravação direta de contingência
						file, err := os.OpenFile(filepath.Join(rootDir, "chaves_encontradas.txt"), os.O_APPEND|os.O_CREATE|os.O_WRONLY, 0644)
						if err == nil {
							defer file.Close()
							file.WriteString(fmt.Sprintf("Data/Hora: %s | Chave privada: %064x | WIF: %s | Wallet: %s\n", result.HoraData, result.Key, result.Wif, result.Wallet))
						}
					}
					// Interromper busca
					a.StopGPUSearch()
					return
				}
			}
		}

		// Esperar o comando finalizar
		cmd.Wait()
		a.GPUActive = false
		a.Results.Stop()
	}()

	return nil
}

// StopGPUSearch interrompe o subprocesso GPU
func (a *AppStruct) StopGPUSearch() {
	if !a.GPUActive {
		return
	}
	a.GPUActive = false
	if a.GPUCancel != nil {
		a.GPUCancel()
	}
	if a.GPUCmd != nil && a.GPUCmd.Process != nil {
		a.GPUCmd.Process.Kill()
	}
	if a.Results != nil {
		a.Results.Stop()
	}
}

// GetGPUStartKey calcula a chave privada inicial baseada nas configurações
func (a *AppStruct) GetGPUStartKey(rangeNumber int, mode int, startPercent float64) string {
	privKeyMinInt := new(big.Int)
	privKeyMaxInt := new(big.Int)
	privKeyMin, _ := a.Ranges.GetMin(rangeNumber)
	privKeyMax, _ := a.Ranges.GetMax(rangeNumber)
	
	// Remover "0x" do prefixo se existir
	minHex := strings.TrimPrefix(privKeyMin, "0x")
	maxHex := strings.TrimPrefix(privKeyMax, "0x")
	
	privKeyMinInt.SetString(minHex, 16)
	privKeyMaxInt.SetString(maxHex, 16)

	startKeyInt := new(big.Int).Set(privKeyMinInt)

	if mode == 2 { // Sequencial
		key, err := a.LastKey.GetLastKey(fmt.Sprintf("%d", rangeNumber))
		if err == nil && key != "" {
			startKeyInt.SetString(key, 16)
		} else if startPercent > 0 {
			rangeKey := new(big.Int).Sub(privKeyMaxInt, privKeyMinInt)
			rangeMultiplier := new(big.Float).Mul(new(big.Float).SetInt(rangeKey), big.NewFloat(startPercent/100.0))
			min := new(big.Int)
			rangeMultiplier.Int(min)
			startKeyInt.Add(privKeyMinInt, min)
		}
	} else if mode == 3 { // Aleatório
		rPercent := rand.Float64() * 100.0
		rangeKey := new(big.Int).Sub(privKeyMaxInt, privKeyMinInt)
		rangeMultiplier := new(big.Float).Mul(new(big.Float).SetInt(rangeKey), big.NewFloat(rPercent/100.0))
		min := new(big.Int)
		rangeMultiplier.Int(min)
		startKeyInt.Add(privKeyMinInt, min)
	}

	return fmt.Sprintf("%064x", startKeyInt)
}
