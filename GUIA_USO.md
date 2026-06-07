# Guia Completo de Uso do BTCGO 🚀

Bem-vindo ao guia oficial do **BTCGO**! Este documento explica detalhadamente o funcionamento de cada módulo, a melhor forma de iniciar e configurar a aplicação (seja em sua máquina local ou em uma VPS remota), a calibração de performance e como gerenciar o ciclo de vida da aplicação.

---

## 📋 Sumário
1. [Configuração em Localhost (Computador Pessoal)](#1-configuração-em-localhost-computador-pessoal)
2. [Configuração em VPS (Servidor em Nuvem)](#2-configuração-em-vps-servidor-em-nuvem)
3. [Atualização da Aplicação (Git Pull e Recompilação)](#3-atualização-da-aplicação-git-pull-e-recompilação)
4. [Diferenças entre os Modos de Busca](#4-diferenças-entre-os-modos-de-busca)
5. [Busca com CPU vs. Aceleração GPU (CUDA)](#5-busca-com-cpu-vs-aceleração-gpu-cuda)
6. [Calibrando Configurações de GPU](#6-calibrando-configurações-de-gpu)
7. [Ferramentas BIP39 (Suite Offline)](#7-ferramentas-bip39-suite-offline)
8. [Resolução de Problemas Comuns](#8-resolução-de-problemas-comuns)

---

## 1. Configuração em Localhost (Computador Pessoal)

Seja no Windows, Linux ou macOS, a execução local é a mais comum se você estiver usando poder de GPU local (CUDA).

### Windows (Interface Simplificada)
1. Certifique-se de ter o [Go instalado](https://go.dev/).
2. Para compilar e abrir tudo automaticamente com 1 clique, execute o script:
   `INICIAR_PAINEL.bat`
3. O script cuidará do build em Go e abrirá o navegador no endereço padrão `http://localhost:8080`.

### Linux / macOS / Windows (Terminal manual)
1. Compile o backend em Go:
   ```bash
   go build -o btcgo ./cmd/main.go
   ```
2. Execute o executável gerado:
   ```bash
   ./btcgo
   ```
3. O servidor abrirá por padrão em `http://localhost:8080`. Se você quiser alterar a porta (ex: 9090):
   ```bash
   ./btcgo -port 9090
   ```

---

## 2. Configuração em VPS (Servidor em Nuvem)

Rodar em uma VPS (como AWS, Google Cloud, DigitalOcean ou Contabo) permite deixar a busca por chaves rodando 24 horas por dia por CPU.

### Passo 1: Instalar Dependências na VPS (Ex: Ubuntu / Debian)
Acesse a VPS via SSH e instale os pacotes básicos necessários:
```bash
sudo apt update
sudo apt install -y git golang nodejs npm screen ufw
```

### Passo 2: Clonar e Compilar a Aplicação
```bash
# Clone o seu repositório privado
git clone https://github.com/1burn/btcgo-dashboard.git
cd btcgo-dashboard

# Instalar dependências e compilar a interface React
cd web
npm install
npm run build
cd ..

# Baixar dependências Go e compilar o backend
go mod tidy
go build -o btcgo ./cmd/main.go
```

### Passo 3: Configurar o Firewall da VPS
Para que você possa acessar o dashboard a partir do navegador no seu computador pessoal, você deve liberar a porta de rede utilizada (por padrão, **8080**):
```bash
# Liberar porta 8080 no firewall interno do Ubuntu
sudo ufw allow 8080/tcp
```
> [!IMPORTANT]
> Se sua VPS estiver hospedada na AWS (EC2), Google Cloud, Azure ou Oracle Cloud, você **também precisa liberar a porta 8080** no painel web da provedora, adicionando uma regra de entrada (Inbound Rule) para tráfego TCP na porta 8080 de qualquer IP (`0.0.0.0/0`).

### Passo 4: Executar e Deixar Rodando em Background
Se você fechar o terminal SSH após rodar `./btcgo`, a aplicação irá parar. Escolha uma das opções abaixo para mantê-la ativa:

#### Opção A: Executar usando `nohup` (Mais simples)
O comando `nohup` ignora o sinal de desligamento do terminal SSH.
```bash
# Iniciar em segundo plano redirecionando logs para btcgo.log
nohup ./btcgo -port 8080 > btcgo.log 2>&1 &
```
* Para monitorar o funcionamento e ver o que está acontecendo:
  ```bash
  tail -f btcgo.log
  ```

#### Opção B: Executar usando `screen` (Recomendado para visualização interativa)
Cria uma sessão de terminal virtual que pode ser acoplada e desacoplada.
```bash
# 1. Cria a tela
screen -S btc-puzzle

# 2. Roda o programa normalmente
./btcgo -port 8080

# 3. Para sair da tela e deixar rodando: Pressione Ctrl + A, depois solte e aperte D (Detach).
# 4. Para voltar à tela quando acessar o SSH novamente:
screen -r btc-puzzle
```

---

## 3. Atualização da Aplicação (Git Pull e Recompilação)

Quando novas correções ou funcionalidades forem adicionadas ao repositório no GitHub, faça o seguinte processo para atualizar a aplicação na VPS:

```bash
# 1. Acesse o diretório
cd ~/btcgo-dashboard

# 2. Derrube o processo antigo para liberar a porta 8080
sudo fuser -k 8080/tcp
pkill btcgo

# 3. Puxe as atualizações do GitHub
git pull

# 4. Atualize e recompile o frontend React
cd web
npm install
npm run build
cd ..

# 5. Recompile o backend Go
go build -o btcgo ./cmd/main.go

# 6. Inicie a aplicação novamente em segundo plano
nohup ./btcgo -port 8080 > btcgo.log 2>&1 &
```

---

## 4. Diferenças entre os Modos de Busca

Ao configurar a busca no painel, você deve definir um modo estratégico:

### A. Modo Início (Do começo do range)
Varre o range do puzzle de forma sequencial linear, a partir do valor mínimo inicial absoluto daquela carteira. Recomendado para testes de desempenho ou depuração.

### B. Modo Sequencial (Persistente)
* Varre as chaves ch/s uma a uma.
* **Salvamento Automático:** Toda vez que a busca para ou o servidor é interrompido, a última chave testada é gravada no arquivo `data/lastkeys.json`. Ao reiniciar a busca sequencial na mesma carteira, o sistema **continua exatamente do ponto onde parou**.
* **Porcentagem de Início:** Permite programar para começar em um ponto específico do range (ex: iniciar a busca em `35.4%` do range).

### C. Modo Aleatório (Random + BadgerDB)
* Sorteia chaves aleatórias em todo o range da carteira e testa lotes lineares.
* **Evitar Repetição com Banco de Dados (BadgerDB):** Quando a opção **"Utilizar DB"** está ativa, o sistema grava as chaves já testadas localmente no banco de dados incorporado. Desta forma, o buscador evita revisitar caminhos já verificados anteriormente.

---

## 5. Busca com CPU vs. Aceleração GPU (CUDA)

* **Busca por CPU:** Executa de forma nativa e paralela distribuindo workers entre os núcleos (threads) do seu processador. É ideal para VPS pequenas e servidores domésticos sem placa dedicada.
* **Busca por GPU (CUDA):** Utiliza as placas de vídeo NVIDIA para computação paralela massiva. Consegue rodar milhões de chaves por segundo, porém exige a presença do utilitário `cacachavecuda.exe` na pasta raiz e drivers NVIDIA atualizados.

---

## 6. Calibrando Configurações de GPU

Para evitar que seu computador trave ou fique sem resposta durante a aceleração gráfica por GPU, ajuste as configurações avançadas de CUDA:

* **Blocks (Grid Size):** Número de blocos em processamento na placa. Aumentar gera mais velocidade, porém consome mais memória de vídeo.
* **Block Size (Threads):** Quantidade de threads por bloco. Recomendável usar múltiplos de 32 (ex: `128`, `256`, `512`).
* **Streams:** Quantidade de transferências concorrentes de dados.

### Valores Recomendados:
* **Placas de Notebook/Antigas (GTX 1050/1650):** Blocks: `1024` ou `2048` | Block Size: `128` | Streams: `2` ou `4`.
* **Placas Médias (RTX 2060/3060/4050/4060):** Blocks: `4096` | Block Size: `256` | Streams: `8`.
* **Placas High-End (RTX 3080/4070/4090):** Blocks: `8192` ou `16384` | Block Size: `256` ou `512` | Streams: `16` ou `32`.

---

## 7. Ferramentas BIP39 (Suite Offline)

Na aba **Ferramentas BIP39**, você pode interagir com frases mnemônicas de forma privada:
* **Gerador:** Cria novas sementes válidas de 12 ou 24 palavras.
* **Validador:** Verifica a validade e checksum criptográfico de uma frase.
* **Recuperador (Missing Word Solver):** Se você esqueceu ou borrou uma das palavras de uma frase anotada, digite a frase no campo inserindo um `?` no lugar da palavra oculta. O sistema testará todas as 2048 palavras do padrão BIP39 em paralelo, indicando a palavra correta em menos de 1 segundo.

---

## 8. Resolução de Problemas Comuns

### 1. Mensagem: `address already in use` ou `bind: address already in use`
* **Causa:** Outro processo (provavelmente uma instância antiga do btcgo) está utilizando a porta 8080.
* **Solução (Linux/VPS):**
  ```bash
  sudo fuser -k 8080/tcp
  pkill btcgo
  ```
* **Solução (Windows):** Feche a janela de prompt de comando antiga ou finalize o processo `btcgo.exe` através do Gerenciador de Tarefas.

### 2. Painel abre mas a tela fica preta
* **Causa:** O backend Go não está rodando na porta correta ou parou de funcionar, impedindo a interface web de receber dados de API estruturados.
* **Solução:** Siga os passos de [Atualização da Aplicação](#3-atualização-da-aplicação-git-pull-e-recompilação) para puxar a versão mais recente que possui tratamento de erro de renderização contra APIs inacessíveis e reinicie o servidor.

### 3. Falha ao acessar pelo IP da VPS
* **Causa:** A porta 8080 está fechada no firewall do sistema operacional ou no provedor de hospedagem.
* **Solução:** Libere a porta com `sudo ufw allow 8080/tcp` e certifique-se de liberar a porta 8080 nas regras de segurança de entrada (Security Groups) do painel do seu provedor de VPS (AWS, GCP, Contabo, etc.).

---
*Bons estudos e boa sorte na busca pelas chaves do puzzle!* 🍀
