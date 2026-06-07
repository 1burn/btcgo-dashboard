# Guia Completo de Uso do BTCGO 🚀
Bem-vindo ao guia oficial do **BTCGO**! Este documento explica detalhadamente o funcionamento de cada módulo, a melhor forma de iniciar e configurar a aplicação e estratégias para tornar sua busca por chaves privadas do Puzzle do Bitcoin o mais eficiente possível.

---

## 📋 Sumário
1. [Como Iniciar o Programa](#1-como-iniciar-o-programa)
2. [O que é o Puzzle do Bitcoin e os Ranges](#2-o-que-é-o-puzzle-do-bitcoin-e-os-ranges)
3. [Diferenças entre os Modos de Busca](#3-diferenças-entre-os-modos-de-busca)
4. [Busca com CPU vs. Aceleração GPU (CUDA)](#4-busca-com-cpu-vs-aceleração-gpu-cuda)
5. [Calibrando Configurações de GPU (Placas Fortes vs. Fracas)](#5-calibrando-configurações-de-gpu-placas-fortes-vs-fracas)
6. [Ferramentas BIP39 (Suite Offline)](#6-ferramentas-bip39-suite-offline)
7. [Dicas Práticas para Máxima Efetividade](#7-dicas-práticas-para-máxima-efetividade)

---

## 1. Como Iniciar o Programa

O **BTCGO** pode ser executado de duas formas principais: o **Painel Web (Dashboard)** interativo e moderno, ou pelo **Console de Linha de Comando (CLI)** clássico.

### Modo Web (Dashboard Integrado - Recomendado)
Por padrão, ao executar o programa, ele iniciará o servidor web interno e abrirá o painel no seu navegador automaticamente.
* **No Windows (Executável pronto):**
  Dê dois cliques em `btcgo.exe` ou rode no terminal (PowerShell/CMD):
  ```powershell
  .\btcgo.exe
  ```
* **Acessando manualmente:** Se o navegador não abrir, acesse pelo endereço:
  `http://localhost:8080`
* **Porta customizada:** Se precisar rodar em outra porta (por exemplo, 9090):
  ```powershell
  .\btcgo.exe -port 9090
  ```

### Modo CLI (Consola Tradicional)
Se você prefere o modo texto direto no terminal, utilize a flag `-cli`:
* **No Windows:**
  ```powershell
  .\btcgo.exe -cli
  ```

---

## 2. O que é o Puzzle do Bitcoin e os Ranges

O **Puzzle do Bitcoin** é um desafio criado em 2015 composto por diversas transações de Bitcoin enviadas para carteiras com chaves privadas de tamanhos crescentes (de 1 bit até 160 bits). A cada número de puzzle correspondente (ex: Carteira 66, Carteira 77), o tamanho da chave privada em bits aumenta, tornando o espaço de chaves progressivamente maior.

### Como escolher a carteira correta para buscar?
No Painel Web, você verá uma lista de ranges numerados com cores que indicam o estado:
* 🟢 **Verde (Unsolved - Não Resolvido):** Chave ainda não localizada pela comunidade. **Estes são os seus alvos!** Foque a sua busca neles (ex: Carteira 66, 77, 85, etc.).
* ⚪ **Cinza (Solved - Resolvido):** A chave privada correspondente já foi encontrada pela comunidade e o saldo de Bitcoins já foi retirado. **Evite buscar nestes ranges**, pois você estará gastando energia à toa.

---

## 3. Diferenças entre os Modos de Busca

Ao iniciar uma pesquisa (seja CPU ou GPU), você deve escolher uma estratégia de varredura:

### A. Modo Início (Do começo do range)
* **Como funciona:** Começa exatamente na menor chave possível daquele range.
* **Eficácia:** Baixa. Como quase todo mundo começa do início, o espaço inicial do range já foi extensamente testado. É recomendado apenas para testes rápidos.

### B. Modo Sequencial
* **Como funciona:** Varre as chaves de forma contínua, uma a uma.
* **Persistência de Progresso:** Ao interromper ou fechar o programa, a última chave testada é salva no arquivo [lastkeys.json](file:///c:/workspace/Procurar%20Bitcoin/btcgo-main/data/lastkeys.json). Quando você clicar em iniciar novamente, o programa **continua exatamente de onde parou**.
* **Porcentagem Inicial:** Caso você queira começar a varredura a partir de um ponto específico do range (por exemplo, começar na metade do caminho), você pode preencher a **Porcentagem do Range (0 a 100%)** no formulário.

### C. Modo Aleatório (Random)
* **Como funciona:** Sorteia pontos aleatórios dentro de todo o range selecionado e faz a varredura a partir desses pontos.
* **Eficácia:** Altíssima para buscas descentralizadas de longo prazo. Evita que você pesquise a mesma área que outros usuários.
* **Número de Registros Random:** Define o tamanho do lote de chaves que o programa gera e testa linearmente antes de sortear um novo ponto de partida aleatório. O valor padrão de **10.000** é ideal para manter um bom fluxo de aleatoriedade sem sobrecarregar a memória.
* **Uso de Banco de Dados (BadgerDB):** Se ativado, o BTCGO salva as chaves e caminhos já visitados em um banco de dados local. Isso evita que o modo aleatório repita testes na mesma zona de chaves no futuro.

---

## 4. Busca com CPU vs. Aceleração GPU (CUDA)

O BTCGO permite buscar chaves utilizando a potência de cálculo do seu processador central (CPU) ou de sua placa de vídeo NVIDIA (GPU).

| Recurso | Busca por CPU | Busca por GPU (CUDA) |
| :--- | :--- | :--- |
| **Hardware** | Qualquer processador | Placas de vídeo NVIDIA compatíveis |
| **Velocidade** | Baixa/Média (milhares de chaves/seg) | Extrema (milhões ou bilhões de chaves/seg) |
| **Consumo** | Alto uso de núcleos da máquina | Focado na placa de vídeo |
| **Configuração** | Apenas selecionar a quantidade de Threads/CPUs | Requer o executável `cacachavecuda.exe` e calibração de blocos |

### Como habilitar o Modo GPU
1. O painel web verifica automaticamente a presença do executável `cacachavecuda.exe` na pasta raiz do projeto.
2. Certifique-se de que o driver de sua placa de vídeo NVIDIA (CUDA) esteja atualizado.
3. No painel, ative a chave **"Usar Aceleração por GPU (CUDA)"**.

---

## 5. Calibrando Configurações de GPU (Placas Fortes vs. Fracas)

No menu de **Configurações Avançadas de GPU**, você pode configurar três parâmetros fundamentais que determinam o desempenho e a estabilidade do buscador CUDA:

### Parâmetros CUDA explicados:
1. **Blocks (Grid Size):** Número de blocos em que o cálculo será dividido na GPU. Valores maiores aumentam a performance, mas exigem mais hardware.
2. **Block Size:** Número de threads de execução paralela por bloco.
3. **Streams:** Quantidade de fluxos simultâneos de envio e recebimento de dados entre o processador e a placa de vídeo.

### Configurações recomendadas:

#### 💻 Para Placas de Vídeo Fracas ou de Notebook (ex: GTX 1050, 1650, MX series)
* **Objetivo:** Evitar travamentos do Windows, telas piscando, queda na interface web ou fechamentos abruptos da aplicação.
* **Configuração recomendada:**
  * **Blocks:** `1024` ou `2048`
  * **Block Size:** `128`
  * **Streams:** `2` ou `4`

#### 🎮 Para Placas de Vídeo Médias (ex: RTX 2060, 3050, 3060, 4050)
* **Objetivo:** Bom equilíbrio entre velocidade e uso do computador para outras tarefas em segundo plano.
* **Configuração recomendada:**
  * **Blocks:** `4096`
  * **Block Size:** `256`
  * **Streams:** `8`

#### 🚀 Para Placas de Vídeo Fortes / Topo de Linha (ex: RTX 3070, 3080, 4070, 4080, 4090)
* **Objetivo:** Extrair a velocidade máxima absoluta de chaves calculadas por segundo.
* **Configuração recomendada:**
  * **Blocks:** `8192` ou `16384`
  * **Block Size:** `256` ou `512`
  * **Streams:** `16` ou `32`

> [!WARNING]
> Se você notar que o seu computador está travando ou a interface web perde a resposta, diminua os valores de **Blocks** e **Streams** nas configurações avançadas antes de reiniciar a busca.

---

## 6. Ferramentas BIP39 (Suite Offline)

Na aba **BIP39 Tools**, você tem acesso a ferramentas de segurança de criptografia para trabalhar com frases semente (Mnemonics) de forma **100% offline e segura**, sem risco de vazamento de dados.

### 🔑 Gerador de Mnemônicos
* **O que faz:** Cria uma nova frase de segurança válida de 12 ou 24 palavras em inglês.
* **Como usar:** Selecione a quantidade de palavras desejada e clique em **"Gerar Frase Mnemônica"**.

### 🔍 Validador de Frases
* **O que faz:** Verifica se sua frase mnemônica é matematicamente válida segundo o padrão BIP39. Ele valida a ortografia das palavras no dicionário oficial e recalcula o checksum criptográfico.
* **Como usar:** Cole a frase de 12 a 24 palavras no campo de texto e clique em **"Validar Mnemônico"**. O painel retornará se a frase é válida ou apontará erros de digitação.

### 🧩 Recuperador de Palavra Faltante (Missing Word Solver)
* **O que faz:** Se você tem uma frase semente onde uma das palavras está borrada, ilegível ou foi anotada incorretamente, o sistema recupera a palavra correta para você.
* **Como usar:** 
  1. Digite a frase conhecida mantendo a ordem correta.
  2. Substitua a palavra perdida pelo caractere `?` (ponto de interrogação). Exemplo:
     `abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon ?`
  3. Clique em **"Recuperar Palavra"**.
  4. O sistema testará todas as 2048 palavras do dicionário BIP39 em paralelo. Devido à validação nativa de checksum ultra rápida, as palavras candidatas corretas serão listadas na tela em menos de 1 segundo.

---

## 7. Dicas Práticas para Máxima Efetividade

* **Varra em mais de uma máquina:** Se você possui mais de um computador rodando o BTCGO, use o **Modo Sequencial** iniciando de porcentagens de range diferentes. Por exemplo:
  * Computador 1 (Fraco): Começa em `0%`
  * Computador 2 (Forte): Começa em `10%`
  * Computador 3 (GPU): Começa em `25%`
* **Monitore as Chaves Encontradas:** Toda vez que o programa encontra uma chave privada válida correspondente ao puzzle selecionado, a varredura é encerrada automaticamente e os dados (Chave privada Hex, formato WIF, data e carteira correspondente) são salvos de forma persistente no arquivo `chaves_encontradas.txt` na pasta do programa, além de aparecerem instantaneamente no painel sob a seção **"Chaves Encontradas"**.
* **Como Desligar Corretamente:** Sempre clique no botão 🟥 **Parar Busca** antes de fechar o programa no terminal. Isso garante que o banco de dados BadgerDB feche de maneira íntegra e que o progresso sequencial atual seja gravado de forma limpa no arquivo `lastkeys.json`.

---
*Bons estudos e boa sorte na busca! 🍀*
