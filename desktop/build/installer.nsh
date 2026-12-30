; Telas próprias do instalador: boas-vindas e atalho na Área de Trabalho. Termos, pasta e conclusão são as telas padrão.
!macro customInstallMode
  ; instala só para a pessoa: não pede administrador e a atualização automática funciona sozinha
  StrCpy $isForceCurrentInstall "1"
!macroend

!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Instalar o TRADEON"
  !define MUI_WELCOMEPAGE_TEXT "Este assistente vai instalar o TRADEON no seu computador.$\r$\n$\r$\nGráficos, scanner, criador de estratégias, IA e alertas em um programa só.$\r$\n$\r$\nClique em Próximo para continuar."
  !insertmacro skipPageIfUpdated
  !insertmacro MUI_PAGE_WELCOME
!macroend

!macro customPageAfterChangeDir
  Var AtalhoCaixa
  Var AtalhoQuer
  Page custom AtalhoAbre AtalhoSai
  Function AtalhoAbre
    ${if} ${isUpdated}
      Abort
    ${endif}
    !insertmacro MUI_HEADER_TEXT "Atalhos" "Escolha onde o TRADEON vai aparecer."
    nsDialogs::Create 1018
    Pop $0
    ${NSD_CreateLabel} 0 0 100% 24u "O TRADEON sempre aparece no Menu Iniciar. Você também quer um atalho na Área de Trabalho?"
    Pop $0
    ${NSD_CreateCheckbox} 0 32u 100% 12u "Criar atalho na Área de Trabalho"
    Pop $AtalhoCaixa
    ${if} $AtalhoQuer != "nao"
      ${NSD_Check} $AtalhoCaixa
    ${endif}
    nsDialogs::Show
  FunctionEnd
  Function AtalhoSai
    ${NSD_GetState} $AtalhoCaixa $0
    ${if} $0 == ${BST_CHECKED}
      StrCpy $AtalhoQuer "sim"
    ${else}
      StrCpy $AtalhoQuer "nao"
    ${endif}
  FunctionEnd
!macroend

!macro customInstall
  ${if} $AtalhoQuer == "nao"
    WinShell::UninstShortcut "$newDesktopLink"
    Delete "$newDesktopLink"
  ${endif}
!macroend
