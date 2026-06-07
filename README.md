# 🚀 BTC GO - Dashboard & Private Key Solver

[![Go Version](https://img.shields.io/badge/Go-1.21%2B-00ADD8?style=for-the-badge&logo=go&logoColor=white)](https://go.dev/)
[![React Version](https://img.shields.io/badge/React-19.0-61DAFB?style=for-the-badge&logo=react&logoColor=black)](https://react.dev/)
[![Vite Version](https://img.shields.io/badge/Vite-8.0-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![CUDA Acceleration](https://img.shields.io/badge/CUDA-NVIDIA-76B900?style=for-the-badge&logo=nvidia&logoColor=white)](#-acelera%C3%A7%C3%A3o-gpu-cuda)
[![Database](https://img.shields.io/badge/BadgerDB-Embedded-orange?style=for-the-badge&logo=databricks&logoColor=white)](#-arquitetura-e-banco-de-dados)

**BTC GO** é uma solução de alta performance desenvolvida para busca paralela e eficiente de chaves privadas do **Puzzle do Bitcoin**. Unindo o poder computacional de baixo nível do **Go** com uma interface moderna em **React 19** e **Vite 8**, o sistema fornece telemetria em tempo real, suite de ferramentas criptográficas BIP39 offline e suporte a aceleração gráfica por GPU (CUDA).

---

## 🖥️ Demonstração da UI
*Painel moderno com tema escuro (Dark Mode), gráficos de velocidade em tempo real, controle de estado de busca e console integrado.*

---

## ✨ Recursos Principais

### 1. ⚡ Alta Performance de Varredura
* **Busca Multi-Threaded por CPU:** Distribuição inteligente de carga de trabalho entre múltiplos núcleos de processamento.
* **Aceleração Gráfica (GPU CUDA):** Integração opcional com solver CUDA nativo para processar milhões ou bilhões de chaves por segundo.
* **Modos de Varredura:**
  * **Sequencial:** Busca contínua e linear a partir de uma porcentagem configurável do range com salvamento automático de estado (`lastkeys.json`).
  * **Aleatório (Random):** Sorteios periódicos de posições de partida com agrupamento de lotes configuráveis.

### 2. 📊 Dashboard Web Moderno
* **Métricas em Tempo Real:** Velocidade (Keys/sec), progresso percentual, total de chaves escaneadas e tempo decorrido.
* **Visualizador de Ranges:** Lista interativa das carteiras do Puzzle com marcação visual de resolvidas (cinza) e não resolvidas (verde).
* **Console de Logs:** Monitoramento detalhado das operações sem necessidade de olhar o terminal do sistema.

### 3. 🔑 BIP39 Suite (100% Offline e Segura)
* **Gerador de Mnemônicos:** Criação rápida de novas frases semente válidas (12 ou 24 palavras).
* **Validador de Frases:** Validação matemática e cálculo de checksum do dicionário oficial BIP39.
* **Recuperador de Palavras Faltantes (Missing Word Solver):** Testa de forma paralela todas as 2.048 palavras oficiais em frações de segundo para recuperar frases com palavras perdidas (marcando com `?`).

### 4. 🗄️ Integração com Banco de Dados BadgerDB
* Salvamento opcional em banco de dados de chaves e caminhos já visitados no modo aleatório para evitar a redondância de busca.

---

## 🛠️ Requisitos
* [Go (v1.21 ou superior)](https://go.dev/doc/install)
* [Git](https://git-scm.com/downloads)
* Acesso ao Terminal
* *(Opcional para GPU)* Placa de vídeo NVIDIA com drivers CUDA instalados e o executável `cacachavecuda.exe` na raiz do projeto.

---

## 🚀 Como Executar

### 📥 1. Clonar o Repositório
```bash
git clone https://github.com/1burn/btcgo-dashboard.git
cd btcgo-dashboard
```

### ⚙️ 2. Instalar Dependências e Inicializar
Instale os pacotes necessários do Go:
```bash
go mod tidy
```

### 🔨 3. Compilar e Rodar o Executável
Você pode compilar o binário localmente:

#### Windows:
```bash
go build -o btcgo.exe ./cmd/main.go
.\btcgo.exe
```

#### Linux / MacOS:
```bash
go build -o btcgo ./cmd/main.go
./btcgo
```

*Nota: Por padrão, o servidor web abrirá em seu navegador no endereço: **`http://localhost:8080`**. Caso queira mudar a porta, utilize a flag `-port`:*
```bash
.\btcgo.exe -port 9090
```

Se preferir rodar no terminal sem a interface gráfica (Dashboard), utilize a flag `-cli`:
```bash
.\btcgo.exe -cli
```

---

## 🐳 Execução via Docker (Container)

Caso prefira isolar a aplicação, você pode construir e rodar a imagem Docker:

1. **Build do container:**
   ```bash
   docker buildx build --no-cache -t btcgo .
   ```
2. **Executar a aplicação:**
   ```bash
   docker run --rm -it -p 8080:8080 --name btcgo btcgo
   ```

---

## ⚙️ Aceleração GPU (CUDA) & Calibração

O BTC GO permite configurar os parâmetros CUDA de acordo com as especificações da sua placa de vídeo nas configurações avançadas do Dashboard:

* **Blocks (Grid Size):** Número de blocos em processamento paralelo na GPU.
* **Block Size:** Número de threads de execução paralela por bloco.
* **Streams:** Fluxos simultâneos de transferência de memória.

### Tabela de Configurações Sugeridas:
| Perfil de GPU | Placa Exemplo | Blocks | Block Size | Streams |
| :--- | :--- | :--- | :--- | :--- |
| **Low-End / Notebook** | GTX 1050, GTX 1650 | `1024` / `2048` | `128` | `2` / `4` |
| **Mid-Range** | RTX 3060, RTX 4050 | `4096` | `256` | `8` |
| **High-End / Enthus.** | RTX 4070, RTX 4090 | `8192` / `16384` | `256` / `512` | `16` / `32` |

---

## 🔒 Segurança em Primeiro Lugar
Toda a lógica da aba **BIP39 Tools** é processada localmente na máquina onde o servidor Go está rodando. **Nenhum dado, mnemônico, palavra-chave ou chave privada é enviado para servidores de terceiros ou para a internet.** Recomenda-se rodar o programa com a internet desconectada para maior garantia de segurança física (Air-Gapped) se você estiver manipulando segredos reais.

---

## 📝 Licença
Este projeto é distribuído sob os termos da licença MIT. Consulte o arquivo `LICENSE` se disponível para mais informações.

*Bons estudos e boa sorte na busca pelas chaves do puzzle!* 🍀
