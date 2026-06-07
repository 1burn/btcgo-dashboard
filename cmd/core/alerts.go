package core

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"os"
	"path/filepath"
	"time"
	"btcgo/cmd/utils"
)

type AlertConfig struct {
	TelegramEnabled   bool   `json:"telegramEnabled"`
	TelegramToken     string `json:"telegramToken"`
	TelegramChatID    string `json:"telegramChatId"`
	DiscordEnabled    bool   `json:"discordEnabled"`
	DiscordWebhookURL string `json:"discordWebhookUrl"`
}

var CurrentAlertConfig AlertConfig

// LoadAlertConfig carrega as configurações de alertas do arquivo JSON
func LoadAlertConfig() error {
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	configPath := filepath.Join(rootDir, "data", "alerts.json")
	file, err := os.Open(configPath)
	if err != nil {
		if os.IsNotExist(err) {
			// Salvar configuração vazia por padrão
			CurrentAlertConfig = AlertConfig{}
			return SaveAlertConfig()
		}
		return err
	}
	defer file.Close()
	return json.NewDecoder(file).Decode(&CurrentAlertConfig)
}

// SaveAlertConfig grava as configurações de alertas no arquivo JSON
func SaveAlertConfig() error {
	rootDir, err := utils.GetPath()
	if err != nil {
		rootDir = "."
	}
	configPath := filepath.Join(rootDir, "data", "alerts.json")
	// Garantir que a pasta exista
	os.MkdirAll(filepath.Dir(configPath), 0755)
	
	file, err := os.Create(configPath)
	if err != nil {
		return err
	}
	defer file.Close()
	
	encoder := json.NewEncoder(file)
	encoder.SetIndent("", "  ")
	return encoder.Encode(&CurrentAlertConfig)
}

// SendKeyNotification dispara alertas assíncronos se estiverem ativados
func SendKeyNotification(wallet string, keyHex string, wif string, dateStr string) {
	msg := fmt.Sprintf("🎉 [BTCGO] Chave Privada Encontrada! 🎉\n\n"+
		"📍 Carteira Alvo: %s\n"+
		"🔑 Chave Privada (Hex): %s\n"+
		"🔐 WIF: %s\n"+
		"📅 Data/Hora: %s\n\n"+
		"🍀 Boa sorte!", wallet, keyHex, wif, dateStr)

	if CurrentAlertConfig.TelegramEnabled && CurrentAlertConfig.TelegramToken != "" && CurrentAlertConfig.TelegramChatID != "" {
		go sendTelegramMessage(CurrentAlertConfig.TelegramToken, CurrentAlertConfig.TelegramChatID, msg)
	}

	if CurrentAlertConfig.DiscordEnabled && CurrentAlertConfig.DiscordWebhookURL != "" {
		go sendDiscordMessage(CurrentAlertConfig.DiscordWebhookURL, msg)
	}
}

func sendTelegramMessage(token, chatID, message string) {
	url := fmt.Sprintf("https://api.telegram.org/bot%s/sendMessage", token)
	payload := map[string]string{
		"chat_id": chatID,
		"text":    message,
	}
	jsonPayload, err := json.Marshal(payload)
	if err != nil {
		return
	}

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Post(url, "application/json", bytes.NewBuffer(jsonPayload))
	if err == nil {
		resp.Body.Close()
	}
}

func sendDiscordMessage(webhookURL, message string) {
	payload := map[string]string{
		"content": message,
	}
	jsonPayload, err := json.Marshal(payload)
	if err != nil {
		return
	}

	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Post(webhookURL, "application/json", bytes.NewBuffer(jsonPayload))
	if err == nil {
		resp.Body.Close()
	}
}
