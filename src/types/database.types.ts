export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      animais: {
        Row: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ano_matriz?: number | null
          ativo?: boolean
          baixa_registrada_em?: string | null
          baixa_registrada_por?: string | null
          categoria: string
          chave_idempotencia?: string | null
          codigo_identificacao: string
          created_at?: string
          created_by?: string | null
          data_baixa?: string | null
          dia_nascimento?: number | null
          id?: string
          mae_id?: string | null
          mes_matriz?: number | null
          mes_nascimento?: number | null
          numero_matriz?: number | null
          observacao_baixa?: string | null
          origem_cadastro?: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ano_matriz?: number | null
          ativo?: boolean
          baixa_registrada_em?: string | null
          baixa_registrada_por?: string | null
          categoria?: string
          chave_idempotencia?: string | null
          codigo_identificacao?: string
          created_at?: string
          created_by?: string | null
          data_baixa?: string | null
          dia_nascimento?: number | null
          id?: string
          mae_id?: string | null
          mes_matriz?: number | null
          mes_nascimento?: number | null
          numero_matriz?: number | null
          observacao_baixa?: string | null
          origem_cadastro?: string
          pasto_id?: string
          raca_id?: string
          sexo?: string
          tipo_baixa?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "animais_baixa_registrada_por_fkey"
            columns: ["baixa_registrada_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animais_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animais_mae_id_fkey"
            columns: ["mae_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animais_pasto_id_fkey"
            columns: ["pasto_id"]
            isOneToOne: false
            referencedRelation: "pastos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animais_raca_id_fkey"
            columns: ["raca_id"]
            isOneToOne: false
            referencedRelation: "racas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "animais_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      aplicacoes_vacina: {
        Row: {
          animal_id: string
          chave_idempotencia: string
          chave_idempotencia_correcao: string | null
          confirmou_duplicidade_mesmo_dia: boolean
          corrigido_em: string | null
          corrigido_por: string | null
          created_at: string
          data_aplicacao: string
          id: string
          motivo_correcao: string | null
          operador_id: string
          status: string
          substituida_por_id: string | null
          vacina_id: string
        }
        ComputedFields: never
        Insert: {
          animal_id: string
          chave_idempotencia: string
          chave_idempotencia_correcao?: string | null
          confirmou_duplicidade_mesmo_dia?: boolean
          corrigido_em?: string | null
          corrigido_por?: string | null
          created_at?: string
          data_aplicacao: string
          id?: string
          motivo_correcao?: string | null
          operador_id: string
          status?: string
          substituida_por_id?: string | null
          vacina_id: string
        }
        Update: {
          animal_id?: string
          chave_idempotencia?: string
          chave_idempotencia_correcao?: string | null
          confirmou_duplicidade_mesmo_dia?: boolean
          corrigido_em?: string | null
          corrigido_por?: string | null
          created_at?: string
          data_aplicacao?: string
          id?: string
          motivo_correcao?: string | null
          operador_id?: string
          status?: string
          substituida_por_id?: string | null
          vacina_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "aplicacoes_vacina_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacina_corrigido_por_fkey"
            columns: ["corrigido_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacina_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacina_substituida_por_id_fkey"
            columns: ["substituida_por_id"]
            isOneToOne: false
            referencedRelation: "aplicacoes_vacina"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aplicacoes_vacina_vacina_id_fkey"
            columns: ["vacina_id"]
            isOneToOne: false
            referencedRelation: "vacinas"
            referencedColumns: ["id"]
          },
        ]
      }
      auditoria_acesso: {
        Row: {
          alvo_perfil_id: string | null
          alvo_usuario_id: string | null
          ator_id: string | null
          ator_origem: string
          created_at: string
          detalhes: NonNullable<Json>
          evento: string
          id: string
        }
        ComputedFields: never
        Insert: {
          alvo_perfil_id?: string | null
          alvo_usuario_id?: string | null
          ator_id?: string | null
          ator_origem: string
          created_at?: string
          detalhes?: NonNullable<Json>
          evento: string
          id?: string
        }
        Update: {
          alvo_perfil_id?: string | null
          alvo_usuario_id?: string | null
          ator_id?: string | null
          ator_origem?: string
          created_at?: string
          detalhes?: NonNullable<Json>
          evento?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "auditoria_acesso_alvo_perfil_id_fkey"
            columns: ["alvo_perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_acesso_alvo_usuario_id_fkey"
            columns: ["alvo_usuario_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "auditoria_acesso_ator_id_fkey"
            columns: ["ator_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      contador_matriz: {
        Row: {
          chave: string
          created_at: string
          ultimo_numero: number
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          chave?: string
          created_at?: string
          ultimo_numero?: number
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          chave?: string
          created_at?: string
          ultimo_numero?: number
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "contador_matriz_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      crias_parto: {
        Row: {
          created_at: string
          cria_id: string
          parto_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          cria_id: string
          parto_id: string
        }
        Update: {
          created_at?: string
          cria_id?: string
          parto_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crias_parto_cria_id_fkey"
            columns: ["cria_id"]
            isOneToOne: true
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "crias_parto_parto_id_fkey"
            columns: ["parto_id"]
            isOneToOne: false
            referencedRelation: "partos"
            referencedColumns: ["id"]
          },
        ]
      }
      desmames: {
        Row: {
          chave_idempotencia: string
          created_at: string
          cria_id: string
          data_desmame: string
          id: string
          mae_id: string
          operador_id: string
        }
        ComputedFields: never
        Insert: {
          chave_idempotencia: string
          created_at?: string
          cria_id: string
          data_desmame: string
          id?: string
          mae_id: string
          operador_id: string
        }
        Update: {
          chave_idempotencia?: string
          created_at?: string
          cria_id?: string
          data_desmame?: string
          id?: string
          mae_id?: string
          operador_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "desmames_cria_id_fkey"
            columns: ["cria_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desmames_mae_id_fkey"
            columns: ["mae_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "desmames_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      movimentacoes: {
        Row: {
          acompanhando_mae_id: string | null
          animal_id: string
          chave_idempotencia: string
          created_at: string
          data_movimentacao: string
          id: string
          operacao_id: string
          operador_id: string
          pasto_destino_id: string
          pasto_origem_id: string
        }
        ComputedFields: never
        Insert: {
          acompanhando_mae_id?: string | null
          animal_id: string
          chave_idempotencia: string
          created_at?: string
          data_movimentacao: string
          id?: string
          operacao_id: string
          operador_id: string
          pasto_destino_id: string
          pasto_origem_id: string
        }
        Update: {
          acompanhando_mae_id?: string | null
          animal_id?: string
          chave_idempotencia?: string
          created_at?: string
          data_movimentacao?: string
          id?: string
          operacao_id?: string
          operador_id?: string
          pasto_destino_id?: string
          pasto_origem_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "movimentacoes_acompanhando_mae_id_fkey"
            columns: ["acompanhando_mae_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_animal_id_fkey"
            columns: ["animal_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_pasto_destino_id_fkey"
            columns: ["pasto_destino_id"]
            isOneToOne: false
            referencedRelation: "pastos"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "movimentacoes_pasto_origem_id_fkey"
            columns: ["pasto_origem_id"]
            isOneToOne: false
            referencedRelation: "pastos"
            referencedColumns: ["id"]
          },
        ]
      }
      partos: {
        Row: {
          chave_idempotencia: string
          created_at: string
          data_parto: string
          id: string
          mae_id: string
          numero_matriz_atribuido: number | null
          operador_id: string
          origem: string
          promoveu_mae: boolean
        }
        ComputedFields: never
        Insert: {
          chave_idempotencia: string
          created_at?: string
          data_parto: string
          id?: string
          mae_id: string
          numero_matriz_atribuido?: number | null
          operador_id: string
          origem?: string
          promoveu_mae?: boolean
        }
        Update: {
          chave_idempotencia?: string
          created_at?: string
          data_parto?: string
          id?: string
          mae_id?: string
          numero_matriz_atribuido?: number | null
          operador_id?: string
          origem?: string
          promoveu_mae?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "partos_mae_id_fkey"
            columns: ["mae_id"]
            isOneToOne: false
            referencedRelation: "animais"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "partos_operador_id_fkey"
            columns: ["operador_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      pastos: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          fazenda: string
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          fazenda: string
          id?: string
          nome: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          fazenda?: string
          id?: string
          nome?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "pastos_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pastos_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      perfil_telas: {
        Row: {
          created_at: string
          perfil_id: string
          tela_codigo: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          perfil_id: string
          tela_codigo: string
        }
        Update: {
          created_at?: string
          perfil_id?: string
          tela_codigo?: string
        }
        Relationships: [
          {
            foreignKeyName: "perfil_telas_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perfil_telas_tela_codigo_fkey"
            columns: ["tela_codigo"]
            isOneToOne: false
            referencedRelation: "telas"
            referencedColumns: ["codigo"]
          },
        ]
      }
      perfis: {
        Row: {
          created_at: string
          descricao: string | null
          id: string
          is_admin: boolean
          nome: string
          protegido: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          descricao?: string | null
          id?: string
          is_admin?: boolean
          nome: string
          protegido?: boolean
          updated_at?: string
        }
        Update: {
          created_at?: string
          descricao?: string | null
          id?: string
          is_admin?: boolean
          nome?: string
          protegido?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      racas: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nome: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nome?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "racas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "racas_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      telas: {
        Row: {
          codigo: string
          created_at: string
          descricao: string | null
          implementada: boolean
          nome: string
          ordem: number
          rota: string
          somente_admin: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          descricao?: string | null
          implementada?: boolean
          nome: string
          ordem?: number
          rota: string
          somente_admin?: boolean
          updated_at?: string
        }
        Update: {
          codigo?: string
          created_at?: string
          descricao?: string | null
          implementada?: boolean
          nome?: string
          ordem?: number
          rota?: string
          somente_admin?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      usuarios: {
        Row: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          email: string
          id: string
          nome: string
          perfil_id: string | null
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string
          email: string
          id: string
          nome: string
          perfil_id?: string | null
          status?: string
          trocar_senha_obrigatorio?: boolean
          updated_at?: string
        }
        Update: {
          aprovado_em?: string | null
          aprovado_por?: string | null
          created_at?: string
          email?: string
          id?: string
          nome?: string
          perfil_id?: string | null
          status?: string
          trocar_senha_obrigatorio?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "usuarios_aprovado_por_fkey"
            columns: ["aprovado_por"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "usuarios_perfil_id_fkey"
            columns: ["perfil_id"]
            isOneToOne: false
            referencedRelation: "perfis"
            referencedColumns: ["id"]
          },
        ]
      }
      vacinas: {
        Row: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nome: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          ativo?: boolean
          created_at?: string
          created_by?: string | null
          id?: string
          nome?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vacinas_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vacinas_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ger_alterar_status_pasto: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: {
          ativo: boolean
          created_at: string
          created_by: string | null
          fazenda: string
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pastos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_alterar_status_raca: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "racas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_alterar_status_vacina: {
        Args: { p_ativo: boolean; p_id: string }
        Returns: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacinas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_aprovar_usuario: {
        Args: { p_perfil_id: string; p_usuario_id: string }
        Returns: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          email: string
          id: string
          nome: string
          perfil_id: string | null
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "usuarios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_atualizar_dados_basicos_animal: {
        Args: {
          p_dia_nascimento?: number
          p_id: string
          p_mes_nascimento?: number
          p_raca_id: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_atualizar_dados_basicos_matriz: {
        Args: {
          p_dia_nascimento?: number
          p_id: string
          p_mes_nascimento?: number
          p_raca_id: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_atualizar_usuario: {
        Args: { p_nome: string; p_perfil_id: string; p_usuario_id: string }
        Returns: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          email: string
          id: string
          nome: string
          perfil_id: string | null
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "usuarios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_bloquear_usuario: {
        Args: { p_usuario_id: string }
        Returns: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          email: string
          id: string
          nome: string
          perfil_id: string | null
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "usuarios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_bootstrap_primeiro_admin: {
        Args: {
          p_email: string
          p_executado_por: string
          p_nome: string
          p_trocar_senha?: boolean
          p_user_id: string
        }
        Returns: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          email: string
          id: string
          nome: string
          perfil_id: string | null
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "usuarios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_cadastrar_cria_legada_ao_pe: {
        Args: {
          p_chave_idempotencia?: string
          p_dia_nascimento?: number
          p_mae_id: string
          p_mes_nascimento?: number
          p_raca_id: string
          p_sexo: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_cadastrar_matriz_existente: {
        Args: {
          p_ano_matriz?: number
          p_dia_nascimento?: number
          p_mae_id?: string
          p_mes_matriz?: number
          p_mes_nascimento?: number
          p_numero_matriz: number
          p_pasto_id: string
          p_raca_id: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_cadastrar_solteiro: {
        Args: {
          p_dia_nascimento?: number
          p_mae_id?: string
          p_mes_nascimento?: number
          p_pasto_id: string
          p_raca_id: string
          p_sexo: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_configurar_contador_matriz: {
        Args: { p_ultimo_numero: number }
        Returns: {
          chave: string
          created_at: string
          ultimo_numero: number
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "contador_matriz"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_confirmar_troca_senha_obrigatoria: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      ger_consultar_rebanho: {
        Args: {
          p_busca?: string
          p_categoria?: string
          p_fazenda?: string
          p_numero_matriz?: number
          p_ordenacao?: string
          p_pagina?: number
          p_pasto_id?: string
          p_por_pagina?: number
          p_raca_id?: string
          p_ref_materna?: number
          p_sexo?: string
          p_status_ao_pe?: string
        }
        Returns: Json
      }
      ger_corrigir_aplicacao_vacina: {
        Args: {
          p_aplicacao_id: string
          p_chave_idempotencia: string
          p_confirmar_duplicidade_mesmo_dia?: boolean
          p_motivo: string
          p_nova_data_aplicacao?: string
          p_nova_vacina_id?: string
          p_substituir?: boolean
        }
        Returns: Json
      }
      ger_excluir_perfil: { Args: { p_perfil_id: string }; Returns: undefined }
      ger_limpar_tabelas_sistema: {
        Args: { p_confirmacao: string; p_tabelas: string[] }
        Returns: Json
      }
      ger_listar_filtros_consultas: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      ger_listar_maes_seletor_desmames: {
        Args: Record<PropertyKey, never>
        Returns: {
          categoria: string
          codigo_identificacao: string
          com_bezerro_ao_pe: boolean
          crias_ao_pe_count: number
          id: string
          numero_matriz: number
          pasto_id: string
          raca_id: string
          total_crias_count: number
        }[]
      }
      ger_listar_maes_seletor_nascimentos: {
        Args: Record<PropertyKey, never>
        Returns: {
          ano_matriz: number
          categoria: string
          codigo_identificacao: string
          com_bezerro_ao_pe: boolean
          crias_ao_pe_count: number
          dia_nascimento: number
          id: string
          mes_matriz: number
          mes_nascimento: number
          numero_matriz: number
          pasto_id: string
          raca_id: string
          total_crias_count: number
        }[]
      }
      ger_listar_maes_seletor_solteiros: {
        Args: Record<PropertyKey, never>
        Returns: {
          categoria: string
          codigo_identificacao: string
          com_bezerro_ao_pe: boolean
          crias_ao_pe_count: number
          id: string
          numero_matriz: number
          pasto_id: string
          raca_id: string
          total_crias_count: number
        }[]
      }
      ger_listar_operadores_seletor_movimentacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nome: string
        }[]
      }
      ger_listar_operadores_seletor_vacinacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          nome: string
        }[]
      }
      ger_listar_origens_nascimento_desmames: {
        Args: Record<PropertyKey, never>
        Returns: {
          cria_id: string
          data_parto: string
          parto_id: string
        }[]
      }
      ger_listar_origens_nascimento_movimentacoes: {
        Args: { p_pasto_id?: string }
        Returns: {
          cria_id: string
          data_parto: string
          parto_id: string
        }[]
      }
      ger_listar_origens_nascimento_solteiros: {
        Args: Record<PropertyKey, never>
        Returns: {
          cria_id: string
          data_parto: string
          parto_id: string
        }[]
      }
      ger_listar_origens_nascimento_vacinacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          cria_id: string
          data_parto: string
          parto_id: string
        }[]
      }
      ger_listar_pastos_seletor_animais: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_pastos_seletor_desmames: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_pastos_seletor_matrizes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_pastos_seletor_movimentacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_pastos_seletor_nascimentos: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_pastos_seletor_solteiros: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_pastos_seletor_vacinacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          fazenda: string
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_animais: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_desmames: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_matrizes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_movimentacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_nascimentos: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_solteiros: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_racas_seletor_vacinacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_listar_resumo_limpeza_dados: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      ger_listar_status_ao_pe_matrizes: {
        Args: Record<PropertyKey, never>
        Returns: {
          com_bezerro_ao_pe: boolean
          crias_ao_pe_count: number
          mae_id: string
          total_crias_count: number
        }[]
      }
      ger_listar_usuarios_admin: {
        Args: Record<PropertyKey, never>
        Returns: {
          aprovado_em: string
          aprovado_por: string
          aprovado_por_nome: string
          created_at: string
          email: string
          email_confirmado: boolean
          id: string
          nome: string
          perfil_id: string
          perfil_is_admin: boolean
          perfil_nome: string
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }[]
      }
      ger_listar_vacinas_seletor_vacinacoes: {
        Args: Record<PropertyKey, never>
        Returns: {
          ativo: boolean
          id: string
          nome: string
        }[]
      }
      ger_obter_rastreabilidade_animal: {
        Args: { p_animal_id: string }
        Returns: Json
      }
      ger_preparar_redefinicao_senha_admin: {
        Args: { p_admin_id: string; p_usuario_id: string }
        Returns: {
          email: string
          id: string
          nome: string
          status: string
        }[]
      }
      ger_reativar_usuario: {
        Args: { p_perfil_id?: string; p_usuario_id: string }
        Returns: {
          aprovado_em: string | null
          aprovado_por: string | null
          created_at: string
          email: string
          id: string
          nome: string
          perfil_id: string | null
          status: string
          trocar_senha_obrigatorio: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "usuarios"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_registrar_aplicacao_vacina: {
        Args: {
          p_animal_id: string
          p_chave_idempotencia: string
          p_confirmar_duplicidade_mesmo_dia?: boolean
          p_data_aplicacao: string
          p_vacina_id: string
        }
        Returns: Json
      }
      ger_registrar_baixa_matriz: {
        Args: {
          p_animal_id: string
          p_data_baixa: string
          p_observacao?: string
          p_tipo_baixa: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_registrar_baixa_solteiro: {
        Args: {
          p_animal_id: string
          p_data_baixa: string
          p_observacao?: string
          p_tipo_baixa: string
        }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_registrar_desmame: {
        Args: {
          p_chave_idempotencia: string
          p_cria_id: string
          p_data_desmame: string
        }
        Returns: Json
      }
      ger_registrar_movimentacao: {
        Args: {
          p_animal_id: string
          p_chave_idempotencia: string
          p_data_movimentacao?: string
          p_pasto_destino_id: string
          p_pasto_origem_esperado_id?: string
        }
        Returns: Json
      }
      ger_registrar_nascimento: {
        Args: {
          p_chave_idempotencia: string
          p_crias: Json
          p_data_parto: string
          p_mae_id: string
        }
        Returns: Json
      }
      ger_registrar_redefinicao_senha_admin: {
        Args: {
          p_admin_id: string
          p_motivo_falha?: string
          p_sucesso: boolean
          p_usuario_id: string
        }
        Returns: undefined
      }
      ger_resumo_consultas_rebanho: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      ger_reverter_baixa_matriz: {
        Args: { p_animal_id: string; p_observacao?: string }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_reverter_baixa_solteiro: {
        Args: { p_animal_id: string; p_observacao?: string }
        Returns: {
          ano_matriz: number | null
          ativo: boolean
          baixa_registrada_em: string | null
          baixa_registrada_por: string | null
          categoria: string
          chave_idempotencia: string | null
          codigo_identificacao: string
          created_at: string
          created_by: string | null
          data_baixa: string | null
          dia_nascimento: number | null
          id: string
          mae_id: string | null
          mes_matriz: number | null
          mes_nascimento: number | null
          numero_matriz: number | null
          observacao_baixa: string | null
          origem_cadastro: string
          pasto_id: string
          raca_id: string
          sexo: string
          tipo_baixa: string | null
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "animais"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_salvar_pasto: {
        Args: { p_fazenda: string; p_id: string; p_nome: string }
        Returns: {
          ativo: boolean
          created_at: string
          created_by: string | null
          fazenda: string
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "pastos"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_salvar_perfil: {
        Args: {
          p_descricao: string
          p_nome: string
          p_perfil_id: string
          p_telas_codigos: string[]
        }
        Returns: {
          created_at: string
          descricao: string | null
          id: string
          is_admin: boolean
          nome: string
          protegido: boolean
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "perfis"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_salvar_raca: {
        Args: { p_id: string; p_nome: string }
        Returns: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "racas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_salvar_vacina: {
        Args: { p_id: string; p_nome: string }
        Returns: {
          ativo: boolean
          created_at: string
          created_by: string | null
          id: string
          nome: string
          updated_at: string
          updated_by: string | null
        }
        SetofOptions: {
          from: "*"
          to: "vacinas"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ger_sessao_atual_valida: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
