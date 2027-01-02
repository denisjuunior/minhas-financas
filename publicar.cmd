@echo off
rem Minhas Financas - publica tudo de uma vez: Apps Script (servidor) + GitHub Pages (app).
chcp 65001 >nul
cd /d "%~dp0"

rem ID da implantacao: tirado do endereco que o app usa (docs\config.js)
set DEPLOY=
for /f "usebackq delims=" %%i in (`node -p "require('fs').readFileSync('docs/config.js','utf8').match(/macros\/s\/([\w-]+)\/exec/)[1]"`) do set DEPLOY=%%i
if "%DEPLOY%"=="" (echo *** Nao achei o endereco do servidor em docs\config.js. *** & goto erro)
set REPO=https://github.com/denisjuunior/minhas-financas.git

echo.
echo [1/3] Enviando ao Apps Script...
call clasp push --force || goto erro

echo.
echo [2/3] Criando nova versao da implantacao (o endereco continua o mesmo)...
call clasp deploy -i %DEPLOY% -d "publicar.cmd %date% %time%" || call clasp update-deployment %DEPLOY% -d "publicar.cmd %date% %time%" || (echo. & echo *** Nao consegui criar a versao pelo clasp. Faca manualmente: Implantar - Gerenciar implantacoes - lapis - Nova versao. *** & pause)

echo.
echo [3/3] GitHub...
where git >nul 2>nul || goto semgit
if not exist _github\.git (
  echo Primeira vez: baixando o repositorio para a pasta _github...
  git clone -q %REPO% _github || goto erro
)
pushd _github
git config core.autocrlf false
git config user.name >nul 2>nul || git config user.name "denisjuunior"
git config user.email >nul 2>nul || git config user.email "denisjuunior@users.noreply.github.com"
rem parte sempre do que ja esta no GitHub (as levas do Claude vao direto para la)
git fetch -q origin || (popd & goto erro)
git reset -q --hard origin/main || (popd & goto erro)
popd
rem copia so o app, o servidor e os testes (faturas, extratos e PDFs nunca vao)
robocopy docs _github\docs /E /NFL /NDL /NJH /NJS /NP /XF *.pdf *.ofx >nul
if errorlevel 8 goto erro
robocopy gas _github\gas /E /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto erro
robocopy tests _github\tests /E /NFL /NDL /NJH /NJS /NP /XF *.pdf *.ofx /XD __pycache__ >nul
if errorlevel 8 goto erro
robocopy . _github LEIA-ME-*.md publicar.cmd /NFL /NDL /NJH /NJS /NP >nul
if errorlevel 8 goto erro
pushd _github
git add -A
git diff --cached --quiet && echo O GitHub ja esta igual a esta pasta. Nada a enviar. && popd && goto fim
echo.
echo Arquivos desta pasta diferentes do GitHub:
git diff --cached --stat
echo.
echo Se aparecer arquivo que voce NAO mexeu, sua pasta esta mais velha que o GitHub
echo (falta extrair o zip de alguma leva). Nesse caso responda N.
choice /c SN /m "Enviar estes arquivos ao GitHub"
if errorlevel 2 (git reset -q --hard origin/main & popd & echo Nada enviado ao GitHub. & goto fim)
git commit -q -m "Publicacao %date% %time%" || (popd & goto erro)
git push -q origin HEAD:main || (popd & goto erro)
popd
goto fim

:semgit
echo.
echo Git nao encontrado: o servidor foi publicado, o GitHub ficou como estava.
goto fim

:erro
echo.
echo *** Parou com erro. Nada foi publicado a partir deste passo. ***
pause
exit /b 1

:fim
echo.
echo Pronto. Se a leva pediu "setup", rode no editor do Apps Script.
echo O app atualiza sozinho ao abrir.
pause
