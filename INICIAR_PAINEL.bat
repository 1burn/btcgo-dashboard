@echo off
title BTC GO - Painel de Busca
echo ===================================================
echo   Iniciando o BTC GO (Servidor Web ^& Dashboard)
echo ===================================================
echo.
echo Compilando o projeto em Go...
go build -o btcgo.exe ./cmd/main.go
if %errorlevel% neq 0 (
    echo.
    echo [ERRO] Falha ao compilar o executavel do Go.
    echo Certifique-se de que o Go esteja instalado e no PATH.
    pause
    exit /b
)
echo.
echo Iniciando o Servidor Web...
echo O painel abrira automaticamente no seu navegador.
echo Para fechar, basta fechar esta janela do terminal.
echo.
.\btcgo.exe
pause
