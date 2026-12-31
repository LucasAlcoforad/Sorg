export type TipoFluxo = "ENTRADA" | "SAIDA";
export type Frequencia = "DIARIO" | "MENSAL";
export type TipoRecorrencia = "INDEFINIDO" | "PARCELADO";

export interface UsuarioResponse {
  id: number;
  id_telegram: number;
  nome: string;
  saldo_total_centavos: number;
  data_referencia: string;
  total_gasto_hoje_centavos: number;
  total_ganho_hoje_centavos: number;
}

export interface AjusteSaldoResponse {
  usuario: UsuarioResponse;
  lancamento_ajuste?: LancamentoResponse;
}

export interface ResumoDiarioResponse {
  id_telegram: number;
  saldo_total_centavos: number;
  saldo_livre_centavos: number;
  cota_diaria_base_centavos: number;
  saldo_diario_restante_hoje_centavos: number;
  total_gasto_hoje_centavos: number;
  total_ganho_hoje_centavos: number;
  dias_restantes_mes: number;
  data_referencia: string;
  total_provisionado_saidas_centavos: number;
  receitas_previstas_mes_centavos: number;
  saldo_projetado_fim_mes_centavos: number;
  deficit_mensal_centavos: number;
  moeda: string;
  fuso_horario: string;
}

export interface LancamentoResponse {
  id: number;
  usuario_id: number;
  tipo_fluxo: TipoFluxo;
  frequencia: Frequencia;
  valor_centavos: number;
  descricao: string;
  data_lancamento: string;
  id_compromisso_origem?: number;
  categoria?: string;
}

export interface ListarLancamentosResponse {
  lancamentos: LancamentoResponse[];
  total_count: number;
  page: number;
  size: number;
  total_pages: number;
}

export interface CompromissoResponse {
  id: number;
  usuario_id: number;
  descricao: string;
  valor_centavos: number;
  tipo_fluxo: TipoFluxo;
  tipo_recorrencia: TipoRecorrencia;
  parcelas_totais?: number;
  parcelas_restantes?: number;
  dia_vencimento?: number;
  ativo: boolean;
  data_inicio: string;
  categoria?: string;
  valor_total_restante_centavos?: number;
  parcela_atual?: number;
  data_termino_prevista?: string;
  liquidado_no_mes_atual: boolean;
}

export interface ListarCompromissosResponse {
  compromissos: CompromissoResponse[];
}

export interface DiaAnaliseProto {
  data: string;
  entradas_centavos: number;
  saidas_centavos: number;
  fluxo_liquido_centavos: number;
  cota_inicial_centavos?: number;
  gasto_diario_centavos: number;
  ganho_diario_centavos: number;
  saldo_diario_final_centavos?: number;
  saldo_total_fechamento_centavos?: number;
  estourou_cota: boolean;
}

export interface FonteCategoriaProto {
  categoria: string;
  total_centavos: number;
  quantidade: number;
  percentual: string;
}

export interface ResumoMensalProto {
  mes: string;
  entradas_centavos: number;
  saidas_centavos: number;
  fluxo_liquido_centavos: number;
}

export interface AnalisePeriodoResponse {
  data_inicio: string;
  data_fim: string;
  total_entradas_centavos: number;
  total_saidas_centavos: number;
  fluxo_liquido_periodo_centavos: number;
  total_dias_prejuizo: number;
  dias: DiaAnaliseProto[];
  fontes_entrada: FonteCategoriaProto[];
  fontes_saida: FonteCategoriaProto[];
  entradas_mensais_centavos: number;
  entradas_diarias_centavos: number;
  saidas_mensais_centavos: number;
  saidas_diarias_centavos: number;
  resumo_mensal: ResumoMensalProto[];
}
