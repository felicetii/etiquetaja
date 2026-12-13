# EtiquetaJá

**Crie, personalize e imprima etiquetas.**

O EtiquetaJá é um editor visual de etiquetas gratuito, desenvolvido pela Axiomatex. Você pode criar etiquetas do zero, personalizar modelos, adicionar QR Codes e códigos de barras e preparar seus arquivos para impressão.

> **Gratuito para usar.** O projeto não possui planos pagos, assinatura ou recursos bloqueados por pagamento.

## O que você pode fazer

- Criar etiquetas em um editor visual com medidas em milímetros.
- Adicionar textos, formas, imagens, QR Codes e códigos de barras CODE128.
- Selecionar, mover, redimensionar, girar, duplicar e excluir elementos.
- Começar com modelos ou criar seus próprios layouts.
- Salvar projetos e modelos personalizados na sua conta.
- Importar e exportar projetos em JSON.
- Configurar preferências e perfis iniciais de impressora.
- Preparar múltiplas cópias e imprimir pelo navegador.

## Como os dados são armazenados

O EtiquetaJá utiliza o Supabase para autenticação e sincronização da biblioteca de projetos e modelos.

- Projetos salvos e modelos personalizados são associados à conta autenticada.
- As tabelas do banco utilizam Row Level Security (RLS) para restringir o acesso aos dados de cada usuário.
- O rascunho atual e algumas preferências do editor permanecem armazenados no navegador.
- Na primeira utilização, dados locais podem ser importados para a biblioteca da conta quando ela ainda não possui registros na nuvem.

A autenticação oferece cadastro e login por e-mail, recuperação de senha e login com Google, desde que o provedor esteja configurado no Supabase.

## Impressão e compatibilidade

Os perfis de fabricantes são configurações iniciais para facilitar o ajuste. Eles não representam certificação nem garantem detecção automática ou comunicação direta com um modelo específico de impressora.

A impressão é realizada pelo navegador e pelo driver instalado no sistema operacional. Papel, escala, margens, resolução, calibração e alinhamento devem ser conferidos antes da produção de etiquetas em quantidade.

Nesta versão, não há comunicação direta com impressoras por ZPL, EPL ou TSPL. Esse tipo de integração exigiria um serviço local ou aplicativo desktop.

## Tecnologias

- React
- TypeScript
- Vite
- Supabase Auth e PostgreSQL
- QR Code e JsBarcode
- Vitest

## Executar localmente

### Requisitos

- Node.js 20 ou superior
- npm

### Instalação

```bash
git clone <URL_DO_REPOSITORIO>
cd etiquetaja
npm install
```

Crie um arquivo `.env.local` na raiz do projeto com as credenciais públicas do seu projeto Supabase:

```env
VITE_SUPABASE_URL=https://SEU_PROJETO.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=SUA_CHAVE_PUBLICA
```

Em seguida, inicie o ambiente de desenvolvimento:

```bash
npm run dev
```

## Verificações

Execute os comandos abaixo antes de publicar alterações:

```bash
npm run test
npm run build
```

Para visualizar a versão de produção localmente:

```bash
npm run preview
```

## Configuração do Supabase

O projeto utiliza migrations versionadas em `supabase/migrations`.

Para configurar uma nova instância:

1. Crie um projeto no Supabase.
2. Configure `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` no ambiente local e no serviço de hospedagem.
3. Aplique as migrations do diretório `supabase/migrations`.
4. Configure a URL do site e as URLs de redirecionamento em Authentication.
5. Se desejar login com Google, configure as credenciais OAuth no Google Cloud e habilite o provedor Google no Supabase.
6. Configure SMTP para o envio de e-mails de autenticação em produção.

**Segurança:** nunca coloque chaves `service_role`, `sb_secret`, senhas ou outros segredos no código frontend ou no repositório. O arquivo `.env.local` não deve ser versionado.

## Publicação

O projeto está preparado para hospedagem como aplicação Vite/SPA. Para publicar na Vercel:

1. Importe o repositório GitHub.
2. Utilize o comando de build `npm run build`.
3. Defina o diretório de saída como `dist`.
4. Configure as variáveis de ambiente do Supabase.
5. Cadastre o domínio de produção nas URLs permitidas do Supabase Auth.

O arquivo `vercel.json` contém a configuração de fallback para as rotas da aplicação.

## Limitações conhecidas

- Desfazer e refazer (undo/redo) ainda não estão implementados.
- Importação de planilhas e geração de etiquetas em lote a partir de dados variáveis ainda não estão disponíveis.
- A opção de PDF utiliza o diálogo de impressão do navegador (Salvar como PDF).
- Perfis de impressora são presets editáveis, não uma lista certificada de compatibilidade.
- A impressão física deve ser testada com a impressora, mídia e driver utilizados.
- O rascunho em edição e algumas preferências continuam locais ao navegador.

## Documentação

- [Aviso de Privacidade](docs/PRIVACY.md)
- [Termos de Uso](docs/TERMS.md)
- [Política de Segurança](SECURITY.md)

## Licença

Este projeto está sob a licença MIT. Consulte o arquivo [LICENSE](LICENSE).

---

Desenvolvido pela **Axiomatex**.
