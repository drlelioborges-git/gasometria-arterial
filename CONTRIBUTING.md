# Como contribuir

Obrigado por olhar este projeto. Gasometria é um aplicativo estático de apoio à leitura de gasometria arterial, feito para profissionais de saúde. A interface e esta documentação estão em português do Brasil.

## Antes de abrir uma issue ou um pull request

- Use apenas números inventados. Não envie foto de laudo real, nome, prontuário, CPF, telefone, endereço ou qualquer dado que identifique um paciente.
- Não cole segredo, token, arquivo `.env` nem identificador de projeto da Vercel.
- Vulnerabilidade de segurança segue o caminho de [SECURITY.md](SECURITY.md), fora de uma issue pública.

Há modelos para [erro](.github/ISSUE_TEMPLATE/bug.yml) e para [sugestão clínica ou funcionalidade](.github/ISSUE_TEMPLATE/sugestao.yml).

## Ambiente

É preciso Node.js 20 ou mais recente. O fluxo contínuo usa Node 22.

```bash
npm install
npm test
npm run dev
```

`npm test` roda a suíte do Vitest, inclusive o OCR do laudo sintético `fixtures/teste-gaso.png`. `npm run build` confere os tipos com `tsc --noEmit` e gera `dist`. Não há ESLint configurado: a checagem estática do projeto é o TypeScript estrito.

## Pull request

1. Crie um branch a partir de `main`.
2. Mantenha a mudança pequena e descrita no modelo de pull request.
3. Rode `npm test` e `npm run build` antes de pedir revisão.
4. Não altere o comportamento clínico de passagem, sem dizer isso no texto do PR.

Conta, faixa ou texto da interpretação pedem cuidado extra. A referência precisa já estar no código ou vir citada no PR para o mantenedor conferir. Não invente citação bibliográfica.

## O que cabe aqui

- Correção de leitura, de fórmula já documentada, de OCR ou de texto.
- Teste novo com caso sintético.
- Clareza da interface no telefone, em português do Brasil.
- Documentação.

## Licença

Ao contribuir, você concorda em licenciar a contribuição sob a [MIT](LICENSE), copyright 2026 Lélio Borges. Arquivos de terceiros em `public/tesseract` e `public/tessdata` permanecem nas licenças de origem, descritas no README.
