package main

import (
	app "btcgo/cmd/core"
	"btcgo/cmd/utils"
	"flag"
)

func main() {
	version := "v0.6.1"

	cliMode := flag.Bool("cli", false, "Executa no modo de console tradicional (CLI)")
	port := flag.Int("port", 8080, "Porta para o servidor web")
	flag.Parse()

	if *cliMode {
		utils.ClearConsole()
		utils.Title(version)
		app.NewApp()
	} else {
		utils.ClearConsole()
		utils.Title(version)
		app.StartWebServer(version, *port)
	}
}

