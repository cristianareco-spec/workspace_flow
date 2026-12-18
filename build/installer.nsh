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

; Navegador do Trama na lista de "Aplicativos padrão" do Windows (Navegador da Web, http, https, .html).
; O Windows não deixa nenhum programa se tornar padrão sozinho: a pessoa escolhe o Trama em
; Configurações > Aplicativos > Aplicativos padrão (o Trama abre essa tela em Ajustes).
!macro customInstall
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama" "" "Trama"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --navegador'
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities" "ApplicationName" "Trama"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities" "ApplicationDescription" "Navegador do Trama, com Copiloto, tela ao vivo e captura para o canvas."
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities" "ApplicationIcon" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities\URLAssociations" "http" "TramaURL"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities\URLAssociations" "https" "TramaURL"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities\FileAssociations" ".htm" "TramaHTML"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities\FileAssociations" ".html" "TramaHTML"
  WriteRegStr HKCU "Software\Clients\StartMenuInternet\Trama\Capabilities\StartMenu" "StartMenuInternet" "Trama"
  WriteRegStr HKCU "Software\RegisteredApplications" "Trama" "Software\Clients\StartMenuInternet\Trama\Capabilities"
  WriteRegStr HKCU "Software\Classes\TramaURL" "" "Página da web (Trama)"
  WriteRegStr HKCU "Software\Classes\TramaURL" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\TramaURL\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Classes\TramaURL\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --abrir-link "%1"'
  WriteRegStr HKCU "Software\Classes\TramaHTML" "" "Documento HTML (Trama)"
  WriteRegStr HKCU "Software\Classes\TramaHTML\DefaultIcon" "" "$INSTDIR\${APP_EXECUTABLE_FILENAME},0"
  WriteRegStr HKCU "Software\Classes\TramaHTML\shell\open\command" "" '"$INSTDIR\${APP_EXECUTABLE_FILENAME}" --abrir-link "%1"'
  ; Avisa o Windows que a lista de programas mudou.
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend

!macro customUnInstall
  DeleteRegKey HKCU "Software\Clients\StartMenuInternet\Trama"
  DeleteRegValue HKCU "Software\RegisteredApplications" "Trama"
  DeleteRegKey HKCU "Software\Classes\TramaURL"
  DeleteRegKey HKCU "Software\Classes\TramaHTML"
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
