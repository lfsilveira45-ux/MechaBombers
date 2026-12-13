# MechaBombers - Guia de Compilação (APK & GitHub Pages)

Este documento descreve os passos para publicar o projeto no **GitHub Pages** e gerar o aplicativo nativo para Android (**APK**).

---

## 1. Publicação no GitHub Pages

O projeto já possui configuração automatizada via GitHub Actions (`.github/workflows/deploy.yml`) e suporte a base path dinâmico em `vite.config.ts`.

### Passos:
1. Crie um repositório no GitHub para o seu projeto.
2. Envie o código para a branch `main` ou `master`:
   ```bash
   git init
   git add .
   git commit -m "feat: MechaBombers complete with APK and GitHub Pages support"
   git branch -M main
   git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
   git push -u origin main
   ```
3. No seu repositório no GitHub, acesse **Settings > Pages**.
4. Em **Build and deployment**, selecione **Source: GitHub Actions**.
5. O workflow irá compilar e publicar automaticamente a cada push na branch principal.

---

## 2. Geração do APK para Android (Capacitor)

O projeto está integrado com **Capacitor** para exportação nativa Android.

### Pré-requisitos:
- [Node.js](https://nodejs.org/) instalado.
- [Android Studio](https://developer.android.com/studio) instalado com o SDK do Android.

### Passos para gerar o APK:

1. **Instalar dependências** (caso ainda não tenha feito):
   ```bash
   npm install
   ```

2. **Adicionar a plataforma Android ao Capacitor** (se o diretório `android/` não existir):
   ```bash
   npx cap add android
   ```

3. **Compilar o projeto web e sincronizar com o Android**:
   ```bash
   npm run cap:build:android
   ```
   *(Este comando roda `vite.build` e copia os arquivos web para a pasta nativa Android).*

4. **Abrir o projeto no Android Studio**:
   ```bash
   npm run cap:android
   ```
   *Ou manualmente:*
   ```bash
   npx cap open android
   ```

5. **Gerar o APK no Android Studio**:
   - No Android Studio, vá em **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
   - O APK de desenvolvimento/debug será gerado na pasta `android/app/build/outputs/apk/debug/app-debug.apk`.
   - Para gerar um APK assinado para distribuição (Release), vá em **Build > Generate Signed Bundle / APK**.
