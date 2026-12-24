# Atlas Estudo

Plataforma pessoal de estudo com React, Vite, Three.js, GSAP, Lenis e Supabase. Publicada em https://atlas-estudo.vercel.app.

## Funcionalidades

- Cadeiras, temas e perguntas guardados no Supabase.
- Perguntas de escolha múltipla com quatro opções, resposta certa e explicação opcional.
- Exames aleatórios de 10 perguntas por cadeira ou tema.
- Exames com perguntas mais erradas ou tentadas e nunca acertadas.
- Aprovação com pelo menos 9 respostas certas.
- Progresso de respostas guardado no navegador através de `localStorage`.
- Criação manual de conteúdo e importação de perguntas em JSON na Biblioteca.

## Preparação local

```bash
npm install
cp .env.example .env.local
npm run dev
```

Preenche `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no `.env.local`. O esquema da base de dados está em [supabase/schema.sql](supabase/schema.sql).

## Importação

Seleciona uma cadeira na Biblioteca e importa um ficheiro JSON neste formato:

```json
[
  {
    "prompt": "Qual é a resposta certa?",
    "options": ["Opção A", "Opção B", "Opção C", "Opção D"],
    "correct_index": 0,
    "topic": "Nome de um tema já criado",
    "explanation": "Explicação opcional."
  }
]
```

`correct_index` começa em 0. Se o nome do tema não corresponder a um tema da cadeira, a pergunta é importada sem tema.

## Acesso

A aplicação não usa contas. As tabelas aceitam leitura e edição públicas para permitir gerir o conteúdo na própria aplicação. Quem tiver o endereço também pode alterar os dados. O progresso fica apenas no navegador onde os exames são feitos.
