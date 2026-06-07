/**
 *	App BTCGO
 */

package core

import (
	"btcgo/cmd/utils"
	"context"
	"fmt"
	"log"
	"math/big"
	"os/exec"
	"path/filepath"
	"runtime"
	"sync/atomic"
	"time"
)

type AppStruct struct {
	Ctx       context.Context
	CtxCancel context.CancelFunc

	LastKey *utils.LastKeyWallet
	Wallets *utils.Wallet
	Ranges  *utils.Range
	Results *utils.Results
	Ticker  *TimerUpdater
	Workers *Workers
	Keys    *GenKeys
	DB      *dbase

	// Channels
	ResultChannel chan *utils.ResultDataStruct
	KeyChannel    chan *big.Int
 
	// Data
	Carteira          string
	RangeNumber       int // id range slice
	Modo              int
	USEDB             int
	MaxWorkers        int
	DesdeInicio       bool
	StartPosPercent   float64
	DBCachedKeysCount int64

	// GPU Fields
	GPUActive          bool
	GPUSpeed           float64
	GPUKeysChecked     float64
	GPUCurrentKey      string
	GPUSearchStartTime time.Time
	GPUCmd             *exec.Cmd
	GPUCancel          context.CancelFunc
}

var App *AppStruct

func NewApp() {
	// Create App Instance
	App = appInit()

	defer func() {
		close(App.ResultChannel)
		close(App.KeyChannel)
		App.DB.Stop()
	}()

	// Load Files
	err := App.loadData()
	if err != nil {
		log.Fatalln(err)
	}

	// Request Prompts
	App.consolePrompts()

	// Set Number Max of CPUs
	App.setCPUs()

	// Start
	App.start()

	<-App.Ctx.Done()
	log.Println("finished")
}

// Init Application
func appInit() *AppStruct {
	rootDir, err := utils.GetPath()
	if err != nil {
		log.Panicln("Erro ao obter o caminho do executável")
	}

	newContext, newCancel := context.WithCancel(context.Background())
	var resultChannel = make(chan *utils.ResultDataStruct, 1)
	var keych = make(chan *big.Int)

	appInstance := &AppStruct{
		// Context
		Ctx:       newContext,
		CtxCancel: newCancel,
		// Channels
		ResultChannel: resultChannel,
		KeyChannel:    keych,

		// create instances
		LastKey: utils.NewLastKeyWallet(filepath.Join(rootDir, "data", "lastkeys.json")),
		Wallets: utils.NewWalletData(filepath.Join(rootDir, "data", "wallets.json")),
		Ranges:  utils.NewRanges(filepath.Join(rootDir, "data", "ranges.json")),
		Ticker:  NewTicker(newContext),
		Workers: NewWorkers(newContext, keych, resultChannel),
		Keys:    NewGenKeys(newContext, keych),
		DB:      NewDatabase(),
	}

	appInstance.Results = utils.NewResults(newContext, resultChannel, filepath.Join(rootDir, "chaves_encontradas.txt"))
	appInstance.Results.OnResultFound = appInstance.handleResultFound

	// Iniciar rotinas de cluster
	if err := LoadClusterConfig(); err == nil {
		StartClusterReporter(newContext)
	} else {
		log.Printf("Aviso: erro ao carregar configurações de cluster: %v\n", err)
	}

	return appInstance
}

// Loading data
func (a *AppStruct) loadData() error {
	// Ultimas Chaves Processadas
	a.LastKey.Load()
	// Carregar as carteiras em memoria
	if err := a.Wallets.Load(); err != nil {
		log.Println("Não foi possivel ler as carteiras")
		return err
	}
	// Carrega Ranges
	if err := a.Ranges.Load(); err != nil {
		log.Println("Não foi possivel ler oa ranges.")
		return err
	}
	return nil
}

// Get User request
func (a *AppStruct) consolePrompts() {
	RequestData()
}

// Set CPUs
func (a *AppStruct) setCPUs() {
	runtime.GOMAXPROCS(a.MaxWorkers)
}

// Start App Calc
func (a *AppStruct) start() {
	// Change Channel Size
	a.KeyChannel = make(chan *big.Int, a.MaxWorkers)
	// Start
	if a.USEDB == 1 {
		a.DB.Start(a.Carteira) // Criar uma db para esta carteira
		go func() {
			count := a.DB.CountKeys()
			atomic.StoreInt64(&a.DBCachedKeysCount, int64(count))
		}()
	}
	a.Results.Start() // Start Rotina que grava os resultados
	a.Ticker.Start(5) // Inicia as actualizaçóes da ultima chave
	a.Keys.Start()    // Gerar Chaves
	a.Workers.Start() // Inicia os workers
}

// Stop App
func (a *AppStruct) Stop(saveLastKey bool) {
	a.Keys.Stop()
	a.Workers.Stop()
	for {
		if !a.Workers.IsStarted {
			break
		}
		time.Sleep(100 * time.Millisecond)
	}
	a.Ticker.Stop()
	a.Results.Stop()
	a.CtxCancel()
}

// StartSearch inicia a busca com parâmetros específicos
func (a *AppStruct) StartSearch(cpus int, rangeNumber int, mode int, startPercent float64, useDb int, numRecsRandom int) error {
	if a.Workers != nil && a.Workers.IsStarted {
		return fmt.Errorf("busca já em execução")
	}

	rootDir, err := utils.GetPath()
	if err != nil {
		return fmt.Errorf("erro ao obter o caminho do executável")
	}

	// Recriar contexto e canais
	a.Ctx, a.CtxCancel = context.WithCancel(context.Background())
	a.ResultChannel = make(chan *utils.ResultDataStruct, 1)
	a.KeyChannel = make(chan *big.Int, cpus)

	// Configurar parâmetros
	a.MaxWorkers = cpus
	a.RangeNumber = rangeNumber
	a.Carteira = fmt.Sprintf("%d", rangeNumber)
	a.Wallets.SetFindWallet(rangeNumber)
	a.Modo = mode
	a.USEDB = useDb
	a.StartPosPercent = startPercent
	a.DesdeInicio = (startPercent == 0 && mode == 2)

	// Re-inicializar componentes de runtime
	a.Results = utils.NewResults(a.Ctx, a.ResultChannel, filepath.Join(rootDir, "chaves_encontradas.txt"))
	a.Results.OnResultFound = a.handleResultFound
	a.Ticker = NewTicker(a.Ctx)
	a.Workers = NewWorkers(a.Ctx, a.KeyChannel, a.ResultChannel)
	a.Keys = NewGenKeys(a.Ctx, a.KeyChannel)
	a.Keys.SetRecs(numRecsRandom)
	a.DB = NewDatabase()

	a.setCPUs()

	// Iniciar rotinas
	if a.USEDB == 1 {
		a.DB.Start(a.Carteira)
		go func() {
			count := a.DB.CountKeys()
			atomic.StoreInt64(&a.DBCachedKeysCount, int64(count))
		}()
	}
	a.Results.Start()
	a.Ticker.Start(5)
	a.Keys.Start()
	
	// Executar workers em background para não travar a API
	go a.Workers.Start()

	return nil
}

// StopSearch interrompe a busca e fecha a base de dados Badger
func (a *AppStruct) StopSearch() {
	if a.Workers == nil || !a.Workers.IsStarted {
		return
	}
	a.Stop(true)
	a.DB.Stop()
}

// handleResultFound dispara alertas via Telegram/Discord
func (a *AppStruct) handleResultFound(data *utils.ResultDataStruct) {
	SendKeyNotification(data.Wallet, fmt.Sprintf("%064x", data.Key), data.Wif, data.HoraData)
}

