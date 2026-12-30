// Servidor das contas (Supabase). A chave é a pública, feita para ficar no app: quem protege os dados são as regras do banco, em servidor/contas.sql.
// Vazio = app sem contas; o progresso fica só no aparelho.
const teste = globalThis.HERMANITO_TESTE;
export const CONTA = teste || { url: 'https://wuuivxhjcaowohbivpmt.supabase.co', chave: 'sb_publishable_GpL5TyBNBkrS4wE1CbTPBA_MGbrO9ae', dominio: 'conta.hermanito.invalid' };
