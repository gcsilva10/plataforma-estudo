# Atlas Estudo

Plataforma pessoal de estudo com React, Vite, Three.js, GSAP, Lenis e Supabase. Publicada em https://atlas-estudo.vercel.app.

## Funcionalidades

- Cadeiras, temas e perguntas guardados no Supabase.
- Perguntas de escolha múltipla com três opções apresentadas por ordem aleatória, resposta certa e explicação obrigatória após a confirmação.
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
    "options": ["Opção A", "Opção B", "Opção C"],
    "correct_index": 0,
    "topic": "Nome de um tema já criado",
    "explanation": "Justificação da resposta certa."
  }
]
```

`correct_index` começa em 0. Se o nome do tema não corresponder a um tema da cadeira, a pergunta é importada sem tema.

## Banco APR

O banco ativo de APR está em [data/apr-bank.json](data/apr-bank.json): **200 perguntas em 4 temas**, apenas sobre a segunda frequência (semanas 6 a 9). Embeddings, Seq2Seq, MiniGPT e RL têm 50 perguntas cada. As 81 perguntas anteriormente criadas sobre as semanas 1 a 5 estão arquivadas em [data/apr-part-a-bank.json](data/apr-part-a-bank.json) e não são importadas para a aplicação. Para verificar o banco ativo e importá-lo sem criar duplicados:

```bash
npm run seed:apr -- --check
npm run seed:apr -- --apply
```

Para atualizar a nota de perguntas no Obsidian a partir do mesmo banco:

```bash
node scripts/export-apr-obsidian.mjs "/caminho/do/cofre/Projetos/Atlas Estudo/Perguntas/APR.md"
```

## Acesso

A aplicação não usa contas. As tabelas aceitam leitura e edição públicas para permitir gerir o conteúdo na própria aplicação. Quem tiver o endereço também pode alterar os dados. O progresso fica apenas no navegador onde os exames são feitos.
