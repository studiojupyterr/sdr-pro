# 🚀 Guia de Deploy — Studio Jupyter SDR PRO

## O que você vai ter no final
- ✅ Sistema acessível de qualquer PC pelo navegador
- ✅ Tela de login com usuário e senha
- ✅ CRM compartilhado entre todos os usuários
- ✅ Sem precisar abrir terminal nunca mais

---

## PASSO 1 — GitHub (5 min)

1. Acesse https://github.com e crie uma conta (se não tiver)
2. Clique em **"New repository"**
3. Nome: `sdr-jupyter-pro` → clique em **Create repository**
4. Baixe e instale o **GitHub Desktop**: https://desktop.github.com
5. No GitHub Desktop: **File → Add local repository** → selecione a pasta `sdr-pro`
6. Clique em **"Publish repository"** → desmarque "Keep this code private" se quiser gratuito
7. Clique em **Publish**

---

## PASSO 2 — Backend no Render (10 min)

1. Acesse https://render.com → crie conta com seu GitHub
2. Clique em **"New +"** → **"Web Service"**
3. Selecione o repositório `sdr-jupyter-pro`
4. Configure:
   - **Name:** `studiojupyter-sdr-pro`
   - **Region:** `Oregon` (mais estável no plano grátis)
   - **Build Command:** `npm install`
   - **Start Command:** `node server.js`
   - **Plan:** Free

5. Em **"Environment Variables"**, adicione:

| Chave | Valor |
|-------|-------|
| `SERPAPI_KEY` | Sua chave da SerpApi |
| `JWT_SECRET` | `studiojupyter_secreto_2024_xyz` (qualquer texto longo) |
| `USERS` | `{"admin":{"senha":"jupyter2024","nome":"Admin"}}` |
| `FRONTEND_URL` | (deixe vazio por enquanto, preenche após Netlify) |

6. Clique em **"Create Web Service"**
7. Aguarde 3-5 minutos. Ao final você recebe uma URL como:
   ```
   https://studiojupyter-sdr-pro.onrender.com
   ```
8. Teste abrindo: `https://studiojupyter-sdr-pro.onrender.com/api/health`
   Deve retornar: `{"status":"ok",...}`

---

## PASSO 3 — Atualizar URL no HTML (2 min)

Abra o arquivo `SDR_REAL.html` no bloco de notas e encontre esta linha:

```javascript
const BACKEND_URL = 'https://studiojupyter-sdr-pro.onrender.com';
```

Troque pelo endereço exato que o Render te deu. Salve o arquivo.

---

## PASSO 4 — Frontend no Netlify (5 min)

1. Acesse https://netlify.com → crie conta
2. Na tela inicial, arraste o arquivo `SDR_REAL.html` direto para a área indicada
   (ou clique em "Deploy manually")
3. Em segundos você recebe uma URL como:
   ```
   https://jovial-einstein-abc123.netlify.app
   ```
4. Volte no Render → seu serviço → **"Environment"**
5. Edite a variável `FRONTEND_URL` e cole a URL do Netlify
6. Clique em **"Save Changes"** — o Render vai reiniciar automaticamente

---

## PASSO 5 — Testar (1 min)

1. Abra a URL do Netlify em qualquer navegador, em qualquer PC
2. Faça login com:
   - **Usuário:** `admin`
   - **Senha:** `jupyter2024`
3. Busque leads, salve no CRM — tudo fica salvo no servidor!

---

## Como adicionar mais usuários

No Render, edite a variável `USERS` com o formato JSON:

```json
{"admin":{"senha":"jupyter2024","nome":"Admin"},"joao":{"senha":"minhasenha123","nome":"João Silva"}}
```

---

## ⚠️ Limitação do plano gratuito do Render

O servidor "dorme" após 15 minutos sem uso. A primeira requisição após o sleep demora ~30 segundos. Para evitar isso, acesse o sistema pelo menos uma vez por dia ou considere o plano Starter ($7/mês).

---

## Domínio personalizado (opcional)

No Netlify, você pode configurar um domínio próprio como `sdr.studiojupyter.com.br` gratuitamente nas configurações de **"Domain management"**.
