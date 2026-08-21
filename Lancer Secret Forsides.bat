@echo off
title Secret Forsides - lancement
cd /d "%~dp0"

echo.
echo   ============================================
echo     SECRET FORSIDES - edition 2026
echo   ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo   [X] Node.js est introuvable.
  echo       Installe-le depuis https://nodejs.org puis relance ce fichier.
  echo.
  pause
  exit /b 1
)

if not exist "node_modules\" (
  echo   [0/3] Premiere installation des dependances. Compte 3 a 5 minutes...
  call npm install
  if errorlevel 1 (
    echo   [X] L'installation a echoue.
    pause
    exit /b 1
  )
  echo.
)

REM ---------------------------------------------------- 1. emulateurs Firebase
curl -s -o nul --max-time 2 http://127.0.0.1:8080
if not errorlevel 1 (
  echo   [1/3] Emulateurs Firebase deja demarres.
  goto seed
)

echo   [1/3] Demarrage des emulateurs Firebase...
start "Emulateurs Firebase - NE PAS FERMER" cmd /k "cd /d "%~dp0" && npm run emu"

echo         Attente de Firestore (jusqu'a 2 minutes)...
set essais=0
:attente_emu
curl -s -o nul --max-time 2 http://127.0.0.1:8080
if not errorlevel 1 goto emu_pret
set /a essais=%essais%+1
if %essais% geq 60 goto emu_echec
timeout /t 2 /nobreak >nul
goto attente_emu

:emu_echec
echo.
echo   [X] Les emulateurs n'ont pas demarre.
echo       Regarde la fenetre "Emulateurs Firebase" : il manque probablement Java.
echo.
pause
exit /b 1

:emu_pret
echo         Emulateurs prets.
echo.

REM --------------------------------------------- 2. contenu des 24 jours + comptes
:seed
echo   [2/3] Chargement des 24 jours et des comptes de test...
call npm run seed >nul 2>nul
if errorlevel 1 (
  echo         Le chargement a echoue. Lance "npm run seed" a la main pour voir pourquoi.
) else (
  echo         Contenu charge.
)
echo.

REM ------------------------------------------------------------ 3. application
curl -s -o nul --max-time 2 http://localhost:3000
if not errorlevel 1 (
  echo   [3/3] Application deja demarree.
  goto ouvrir
)

echo   [3/3] Demarrage de l'application...
start "Application Secret Forsides - NE PAS FERMER" cmd /k "cd /d "%~dp0" && npm run dev"

echo         Attente du serveur...
set essais=0
:attente_app
curl -s -o nul --max-time 2 http://localhost:3000
if not errorlevel 1 goto ouvrir
set /a essais=%essais%+1
if %essais% geq 60 goto app_echec
timeout /t 2 /nobreak >nul
goto attente_app

:app_echec
echo.
echo   [X] L'application n'a pas demarre. Regarde la fenetre "Application".
echo.
pause
exit /b 1

:ouvrir
start "" http://localhost:3000

echo.
echo   ============================================
echo     C'EST PRET
echo   ============================================
echo.
echo   Application    http://localhost:3000
echo   Administration http://localhost:3000/admin
echo   Base de test   http://localhost:4000
echo.
echo   Se connecter avec un de ces comptes (mot de passe : noel2026)
echo.
echo     alice@forsides.com    ADMINISTRATRICE
echo     bob@forsides.com
echo     chloe@forsides.com
echo     david@forsides.com
echo     eve@forsides.com
echo.
echo   POUR OUVRIR N'IMPORTE QUELLE CASE
echo   ---------------------------------
echo   En bas a gauche de l'ecran, un petit bouton rond ouvre le panneau
echo   de developpement. Regle la date au 24 decembre : les 24 portes se
echo   deverrouillent d'un coup et tu peux entrer dans chacune.
echo.
echo   Pour tout arreter : ferme les deux fenetres noires
echo   "Emulateurs Firebase" et "Application Secret Forsides".
echo.
pause
