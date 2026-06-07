# 🚀 BTC GO - Dashboard & Private Key Solver

[![Go Version](https://img.shields.io/badge/Go-1.21%2B-00ADD8?style=for-the-badge&logo=go&logoColor=white)](https://go.dev/)
[![React Version](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite Version](https://img.shields.io/badge/Vite-8.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![CUDA Acceleration](https://img.shields.io/badge/CUDA-NVIDIA-76B900?style=for-the-badge&logo=nvidia&logoColor=white)](#-aceleração-gpu-cuda)
[![Database](https://img.shields.io/badge/BadgerDB-Embedded-orange?style=for-the-badge&logo=databricks&logoColor=white)](#-arquitetura-e-banco-de-dados)

**BTC GO** é uma solução de alta performance desenvolvida para busca paralela e eficiente de chaves privadas do **Puzzle do Bitcoin**. Unindo o poder computacional do **Go** no backend com uma interface moderna em **React 19** e **Vite 8**, o sistema fornece telemetria em tempo real, suite de ferramentas criptográficas BIP39 offline e suporte a aceleração gráfica por GPU (CUDA).

---

## ✨ Recursos Principais
* **Busca Multi-Threaded por CPU:** Distribuição de carga inteligente e otimizada entre núcleos de CPU.
* **Aceleração Gráfica (GPU CUDA):** Integração com o solver nativo para calcular milhões/bilhões de chaves por segundo.
* **Modos de Busca:** Sequencial (com histórico automático `lastkeys.json`), Randômico (lotes de sorteio) e Início do Range.
* **BadgerDB Integrada:** Banco de dados chave-valor para salvar chaves testadas e evitar redundâncias no modo aleatório.
* **Painel Web Moderno:** Interface premium e responsiva com tema escuro (Dark Mode) e gráficos dinâmicos de velocidade.
* **BIP39 Suite Offline:** Gerador, validador de frases de semente e recuperador inteligente de palavras perdidas (`?`).

---

## 💻 Instalação & Execução em LOCALHOST

### 📥 1. Clonar o Repositório
```bash
git clone https://github.com/1burn/btcgo-dashboard.git
cd btcgo-dashboard
```

### ⚙️ 2. Executar no Windows (Script Prático)
Dê um duplo clique no arquivo `INICIAR_PAINEL.bat` na raiz do projeto. Ele compilará o Go e abrirá o painel no navegador em `http://localhost:8080` automaticamente.

### 🐧 3. Executar Manualmente (Linux / macOS / Windows)
Compile o backend do Go e execute-o:
```bash
# Compilar
go build -o btcgo ./cmd/main.go

# Rodar (porta padrão 8080)
./btcgo

# Se quiser especificar outra porta
./btcgo -port 9090
```
O painel abrirá automaticamente em `http://localhost:8080` (ou na porta definida).

---

## 🌐 Instalação & Execução em VPS (Ubuntu/Debian)

Para rodar em um servidor VPS e acessar o dashboard pelo IP público (ex: `http://34.228.198.108:8080`), siga estes passos:

### 🛠️ 1. Preparar o Servidor
Instale o Go e Node.js na VPS (caso não tenha instalado):
```bash
sudo apt update
sudo apt install -y git golang nodejs npm screen
```

### 📥 2. Baixar e Compilar o Projeto
```bash
# Clone e entre na pasta
git clone https://github.com/1burn/btcgo-dashboard.git
cd btcgo-dashboard

# Instalar dependências e compilar o frontend React
cd web
npm install
npm run build
cd ..

# Baixar pacotes Go e compilar o backend
go mod tidy
go build -o btcgo ./cmd/main.go
```

### 🚀 3. Executar em Segundo Plano na VPS

#### Opção A: Executar com `nohup` (Recomendado & Simples)
Permite que o programa rode em segundo plano mesmo se você fechar o terminal SSH:
```bash
# Rodar na porta 8080
nohup ./btcgo -port 8080 > btcgo.log 2>&1 &
```
* O log do servidor ficará salvo em `btcgo.log`. Use `tail -f btcgo.log` para assistir ao console.

#### Opção B: Executar usando `screen` (Interativo)
Permite criar uma sessão de terminal virtual isolada:
```bash
# Criar uma tela chamada "btc-puzzle"
screen -S btc-puzzle

# Rodar a aplicação dentro da tela
./btcgo -port 8080

# Para sair da tela sem fechar o processo: Pressione [Ctrl] + [A] e depois [D] (Detach).
# Para voltar para a tela quando reabrir o SSH:
screen -r btc-puzzle
```

### 🛑 4. Gerenciar Processos e Portas na VPS
Se a porta `8080` já estiver ocupada ou você precisar derrubar o processo antigo para atualizar a versão:
```bash
# Descobrir qual processo está rodando na porta 8080 e derrubá-lo
sudo fuser -k 8080/tcp

# Ou parar todos os processos btcgo ativos
pkill btcgo
```

> [!IMPORTANT]
> **Liberar Porta no Firewall:** Certifique-se de liberar a porta **8080** (ou a porta escolhida) no firewall da VPS (ex: `sudo ufw allow 8080/tcp`) ou nas regras de segurança da sua provedora (AWS Security Group, GCP Firewall, Azure Network Security, etc.) para conseguir abrir o painel pelo IP externo.

---

## 🐳 Execução via Docker (Alternativa)
```bash
# Build da imagem
docker build -t btcgo .

# Executar mapeando a porta 8080
docker run -d --rm -p 8080:8080 --name btcgo btcgo
```

---

## ⚙️ Aceleração GPU (CUDA) & Calibração
Para utilizar aceleração por placa de vídeo NVIDIA, coloque o executável compilado `cacachavecuda.exe` na raiz do projeto e configure os parâmetros na aba de busca:

| Perfil de GPU | Placa Exemplo | Blocks (Blocks) | Block Size (Threads) | Streams |
| :--- | :--- | :--- | :--- | :--- |
| **Low-End / Notebook** | GTX 1050, GTX 1650 | `1024` ou `2048` | `128` | `2` ou `4` |
| **Mid-Range** | RTX 3060, RTX 4050 | `4096` | `256` | `8` |
| **High-End / Enthus.** | RTX 4070, RTX 4090 | `8192` ou `16384` | `256` ou `512` | `16` ou `32` |

---

## 🔒 Segurança em Primeiro Lugar
A suite de ferramentas **BIP39 Tools** executa 100% no lado do servidor (no seu próprio hardware/VPS) e **não envia nenhuma informação para a internet**. Para segurança máxima com carteiras de valor real, execute em modo isolado (Air-Gapped / Sem internet).

*Bons estudos e boa sorte na busca pelas chaves do puzzle!* 🍀
