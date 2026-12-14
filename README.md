# my space!

Agenda, tarefas e finanças em um lugar só, com um visual simples e adaptado
para computador e celular.

**[Abrir demonstração](https://myspacedc.pages.dev/visualizacao/agenda)**

A demonstração é pública e somente para visualizar. Todos os nomes,
tarefas, valores, contas e lançamentos exibidos são fictícios.

## Preview no computador

![my space! no computador, com dados financeiros fictícios](docs/preview-desktop.png)

## Preview no celular

<img src="docs/preview-mobile.png" width="360" alt="my space! no celular, com tarefas fictícias" />

## O que você encontra

| Área | Conteúdo |
| --- | --- |
| Agenda | Dia, semana e mês, com compromissos fictícios e tarefas com data. |
| Tarefas | Projetos, relatórios e tarefas curtas, médias ou longas. |
| Finanças | Entradas, saídas, resumo, despesas fixas, compras e calculadora. |

As telas funcionam nos caminhos `/agenda`, `/tarefas` e `/financas`.
Na demonstração publicada, use `/visualizacao/agenda`,
`/visualizacao/tarefas` ou `/visualizacao/financas`.

## Rodar localmente

Requer Node.js 22.18 ou mais recente e npm.

```sh
npm ci
npm run dev
```

Para compilar e conferir o resultado:

```sh
npm run build
npm run preview
```

## Privacidade

Este repositório é uma edição de demonstração. Contém apenas a interface,
as regras de apresentação e os exemplos fictícios. Não inclui bancos,
credenciais, sessões, históricos privados, arquivos de ambiente ou o
backend pessoal. A compilação força o modo de demonstração: não consulta
APIs pessoais e recusa operações de gravação.

A agenda pública usa exemplos e não se conecta ao Google. As áreas usam os nomes
fictícios Estúdio Aurora e Clube Horizonte. Os saldos e lançamentos da
demonstração não representam contas reais.

## Tecnologia

React, TypeScript e Vite, com estilos responsivos, fontes hospedadas
localmente e ícones SVG. A bússola identifica o aplicativo e a aba do navegador.
