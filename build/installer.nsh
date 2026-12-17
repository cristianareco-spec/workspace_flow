; Fecha todos os processos do Trama antes de instalar ou desinstalar.
; O Claude Desktop mantém um Trama.exe rodando como servidor MCP (e pode reabri-lo); o aviso
; "atualizando" faz o servidor MCP novo se encerrar sozinho e não reabrir o app durante a instalação.
!macro customCheckAppRunning
  !ifndef TRAMA_CHECK_N
    !define TRAMA_CHECK_N 0
  !endif
  !define /redef /math TRAMA_CHECK_N ${TRAMA_CHECK_N} + 1

  CreateDirectory "$APPDATA\${PRODUCT_NAME}"
  FileOpen $0 "$APPDATA\${PRODUCT_NAME}\atualizando" w
  FileWrite $0 "instalador"
  FileClose $0

  StrCpy $R1 0
  trama_kill_${TRAMA_CHECK_N}:
    nsExec::Exec `"$SYSDIR\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -ExecutionPolicy Bypass -C "Get-CimInstance Win32_Process | ? { $$_.Path -and $$_.Path.StartsWith('$INSTDIR', 'CurrentCultureIgnoreCase') } | % { Stop-Process -Id $$_.ProcessId -Force -ErrorAction SilentlyContinue }"`
    Pop $0
    nsExec::Exec `"$SYSDIR\cmd.exe" /C taskkill /F /T /IM "${APP_EXECUTABLE_FILENAME}"`
    Pop $0
    Sleep 700
    IntOp $R1 $R1 + 1
    nsExec::Exec `"$SYSDIR\cmd.exe" /C tasklist /FI "IMAGENAME eq ${APP_EXECUTABLE_FILENAME}" /NH | "$SYSDIR\findstr.exe" /I /C:"${APP_EXECUTABLE_FILENAME}"`
    Pop $0
    ${If} $0 == 0
      ${If} $R1 < 10
        Goto trama_kill_${TRAMA_CHECK_N}
      ${EndIf}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "O Trama continua aberto em segundo plano, provavelmente pelo Claude Desktop (integração MCP).$\r$\n$\r$\nFeche o Claude Desktop pelo ícone perto do relógio (botão direito > Sair) e clique em Repetir." /SD IDCANCEL IDRETRY trama_retry_${TRAMA_CHECK_N}
      Quit
      trama_retry_${TRAMA_CHECK_N}:
      StrCpy $R1 0
      Goto trama_kill_${TRAMA_CHECK_N}
    ${EndIf}
  Sleep 300
!macroend
