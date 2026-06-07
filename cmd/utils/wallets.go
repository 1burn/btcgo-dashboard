/**
 * BTCGO
 *
 * Modulo : Carteiras
 */

package utils

import (
	"encoding/json"
	"fmt"
	"os"
	"sort"
)

// Wallet Struct
type Wallet struct {
	FileName         string
	SearchingWallets string
	DataWallet       map[string]bool
	DataWalletID     map[int]string
}

// Cria uma instancia
func NewWalletData(filename string) *Wallet {
	return &Wallet{
		FileName:         filename,
		SearchingWallets: "",
		DataWallet:       make(map[string]bool),
		DataWalletID:     make(map[int]string),
	}
}

// Ler Carteiras para memoria
func (w *Wallet) Load() error {
	bytes, err := os.ReadFile(w.FileName)
	if err != nil {
		return err
	}
	type WalletsTemp struct {
		Addresses []string `json:"wallets"`
	}
	var walletsTemp WalletsTemp
	if err := json.Unmarshal(bytes, &walletsTemp); err != nil {
		return err
	}
	for i, address := range walletsTemp.Addresses {
		w.DataWallet[string(Decode(address)[1:21])] = true
		//w.DataWallet[address] = true
		w.DataWalletID[i] = address
	}
	return nil
}

// Verifica se a carteira Existe
func (w Wallet) Exist(wallet string) bool {
	if _, ok := w.DataWallet[wallet]; ok {
		return true
	}
	return false
}

// Set Wallet to Find
func (w *Wallet) SetFindWallet(walletid int) {
	w.SearchingWallets = w.DataWalletID[walletid-1]
	fmt.Println(w.DataWalletID[walletid-1])
}

// Is this Wallet need Find
func (w *Wallet) IsSearchWallet(wallet string) bool {
	return w.SearchingWallets == wallet
}

// AddWallet insere uma nova carteira, decodifica e salva no disco
func (w *Wallet) AddWallet(address string) error {
	// Verificar se já existe
	for _, addr := range w.DataWalletID {
		if addr == address {
			return nil // Já cadastrado
		}
	}

	// Adicionar em memória
	nextIdx := len(w.DataWalletID)
	w.DataWallet[string(Decode(address)[1:21])] = true
	w.DataWalletID[nextIdx] = address

	// Gravar no arquivo
	return w.Save()
}

// DeleteWallet remove uma carteira, atualiza o mapa e salva no disco
func (w *Wallet) DeleteWallet(address string) error {
	found := false
	var indexToRemove int
	for idx, addr := range w.DataWalletID {
		if addr == address {
			found = true
			indexToRemove = idx
			break
		}
	}

	if !found {
		return fmt.Errorf("carteira não encontrada")
	}

	// Remover das estruturas de memória
	delete(w.DataWallet, string(Decode(address)[1:21]))
	delete(w.DataWalletID, indexToRemove)

	// Reordenar os índices de DataWalletID para ficarem contíguos (0, 1, 2, ...)
	tempMap := make(map[int]string)
	i := 0
	var keys []int
	for k := range w.DataWalletID {
		keys = append(keys, k)
	}
	sort.Ints(keys)

	for _, k := range keys {
		tempMap[i] = w.DataWalletID[k]
		i++
	}
	w.DataWalletID = tempMap

	return w.Save()
}

// Save serializa as carteiras em memória de volta para wallets.json
func (w *Wallet) Save() error {
	type WalletsTemp struct {
		Addresses []string `json:"wallets"`
	}

	var list []string
	var keys []int
	for k := range w.DataWalletID {
		keys = append(keys, k)
	}
	sort.Ints(keys)

	for _, k := range keys {
		list = append(list, w.DataWalletID[k])
	}

	walletsTemp := WalletsTemp{Addresses: list}
	bytes, err := json.MarshalIndent(walletsTemp, "", "  ")
	if err != nil {
		return err
	}
	return os.WriteFile(w.FileName, bytes, 0644)
}
