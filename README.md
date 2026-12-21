# Luís Augusto — Portfólio Criativo

Site de portfólio (designer, videomaker e publicitário) em React + Vite,
identidade azul #004AAD sobre papel, polaroids e microanimações.
Idiomas: PT (padrão), EN, ES e FR no seletor do canto superior direito.

## Rodar local

```sh
npm install
npm run dev
```

## Banco e admin (Firebase + ImageKit)

O site público funciona sem banco, com os 4 projetos padrão. Para ativar
o `/admin` (login e-mail/senha, CRUD de projetos, upload de imagem):

1. Criar um projeto no [console do Firebase](https://console.firebase.google.com)
   (ex.: `luis-portfolio`), ativar **Authentication → E-mail/senha** e
   **Firestore Database**.
2. Criar o usuário admin em Authentication e, no Firestore, o documento
   `users/<uid>` com o campo `role: "admin"`.
3. Publicar as regras de `firestore.rules` no Firestore.
4. Na Vercel, preencher as variáveis (ver `.env.example`):
   `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`,
   `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_MESSAGING_SENDER_ID`,
   `VITE_FIREBASE_APP_ID` e as do ImageKit (`IMAGEKIT_PRIVATE_KEY`,
   `IMAGEKIT_PUBLIC_KEY`, `IMAGEKIT_URL_ENDPOINT`). A chave privada do
   ImageKit fica só na Vercel, nunca no código.
5. Novo deploy. Em `/admin`, importar os 4 projetos padrão e editar à vontade.

O upload de imagem passa por `/api/imagekit-auth`, que só assina para uma
sessão Firebase válida.
