export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  public: {
    Tables: {
      account_preferences: {
        Row: {
          auth_user_id: string
          id: number
          key: string
          set_at: string
          team_id: number | null
          value: Json
        }
        Insert: {
          auth_user_id: string
          id?: never
          key: string
          set_at?: string
          team_id?: number | null
          value: Json
        }
        Update: {
          auth_user_id?: string
          id?: never
          key?: string
          set_at?: string
          team_id?: number | null
          value?: Json
        }
        Relationships: [
          {
            foreignKeyName: "account_preferences_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      application_starter_questions: {
        Row: {
          answer_type: string
          choices: string[]
          default_on: boolean
          default_required: boolean
          group_name: string
          key: string
          label: string
          max_length: number | null
          prompt: string
          sort_order: number
        }
        Insert: {
          answer_type: string
          choices?: string[]
          default_on: boolean
          default_required: boolean
          group_name: string
          key: string
          label: string
          max_length?: number | null
          prompt: string
          sort_order: number
        }
        Update: {
          answer_type?: string
          choices?: string[]
          default_on?: boolean
          default_required?: boolean
          group_name?: string
          key?: string
          label?: string
          max_length?: number | null
          prompt?: string
          sort_order?: number
        }
        Relationships: []
      }
      attendance: {
        Row: {
          excluded_for_alt: boolean
          id: number
          player_id: number | null
          raid_date: string
          report_excluded: boolean
          report_id: string | null
          report_title: string | null
          source: string
          status: string | null
          team_id: number
        }
        Insert: {
          excluded_for_alt?: boolean
          id?: number
          player_id?: number | null
          raid_date: string
          report_excluded?: boolean
          report_id?: string | null
          report_title?: string | null
          source?: string
          status?: string | null
          team_id: number
        }
        Update: {
          excluded_for_alt?: boolean
          id?: number
          player_id?: number | null
          raid_date?: string
          report_excluded?: boolean
          report_id?: string | null
          report_title?: string | null
          source?: string
          status?: string | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "attendance_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "attendance_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "attendance_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_log_names: {
        Row: {
          character_name: string
          raid_date: string
          report_id: string
          seen_at: string
          team_id: number
        }
        Insert: {
          character_name: string
          raid_date: string
          report_id: string
          seen_at?: string
          team_id: number
        }
        Update: {
          character_name?: string
          raid_date?: string
          report_id?: string
          seen_at?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "attendance_log_names_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          action: string
          actor_id: string | null
          automatic: boolean
          created_at: string
          detail: Json | null
          id: number
          target_id: number | null
          target_type: string | null
          team_id: number | null
        }
        Insert: {
          action: string
          actor_id?: string | null
          automatic?: boolean
          created_at?: string
          detail?: Json | null
          id?: number
          target_id?: number | null
          target_type?: string | null
          team_id?: number | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          automatic?: boolean
          created_at?: string
          detail?: Json | null
          id?: number
          target_id?: number | null
          target_type?: string | null
          team_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      bis_requests: {
        Row: {
          bis_link: string
          id: number
          officer_notes: string | null
          player_id: number | null
          player_note: string | null
          status: string
          submitted_at: string
          team_id: number
        }
        Insert: {
          bis_link: string
          id?: number
          officer_notes?: string | null
          player_id?: number | null
          player_note?: string | null
          status?: string
          submitted_at?: string
          team_id: number
        }
        Update: {
          bis_link?: string
          id?: number
          officer_notes?: string | null
          player_id?: number | null
          player_note?: string | null
          status?: string
          submitted_at?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "bis_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bis_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "bis_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "bis_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      boe_items: {
        Row: {
          ah_fee: number | null
          ah_price: number | null
          buyer_name: string | null
          created_at: string
          finder_discord_id: string | null
          finder_name: string | null
          finder_payout: number | null
          found_at: string
          found_posted_at: string | null
          guild_cut: number | null
          id: number
          item_id: number | null
          item_name: string
          member_rate_pct: number | null
          note: string | null
          payout_donated: boolean
          payout_floor: number | null
          payout_paid_at: string | null
          payout_pivot: number | null
          player_id: number | null
          retired_at: string | null
          sale_channel: string | null
          sale_price: number | null
          season: string | null
          sold_at: string | null
          status: string
          team_id: number
          track: string | null
          updated_at: string | null
          upgrade_rank: string | null
        }
        Insert: {
          ah_fee?: number | null
          ah_price?: number | null
          buyer_name?: string | null
          created_at?: string
          finder_discord_id?: string | null
          finder_name?: string | null
          finder_payout?: number | null
          found_at?: string
          found_posted_at?: string | null
          guild_cut?: number | null
          id?: number
          item_id?: number | null
          item_name: string
          member_rate_pct?: number | null
          note?: string | null
          payout_donated?: boolean
          payout_floor?: number | null
          payout_paid_at?: string | null
          payout_pivot?: number | null
          player_id?: number | null
          retired_at?: string | null
          sale_channel?: string | null
          sale_price?: number | null
          season?: string | null
          sold_at?: string | null
          status?: string
          team_id: number
          track?: string | null
          updated_at?: string | null
          upgrade_rank?: string | null
        }
        Update: {
          ah_fee?: number | null
          ah_price?: number | null
          buyer_name?: string | null
          created_at?: string
          finder_discord_id?: string | null
          finder_name?: string | null
          finder_payout?: number | null
          found_at?: string
          found_posted_at?: string | null
          guild_cut?: number | null
          id?: number
          item_id?: number | null
          item_name?: string
          member_rate_pct?: number | null
          note?: string | null
          payout_donated?: boolean
          payout_floor?: number | null
          payout_paid_at?: string | null
          payout_pivot?: number | null
          player_id?: number | null
          retired_at?: string | null
          sale_channel?: string | null
          sale_price?: number | null
          season?: string | null
          sold_at?: string | null
          status?: string
          team_id?: number
          track?: string | null
          updated_at?: string | null
          upgrade_rank?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boe_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boe_items_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boe_items_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "boe_items_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "boe_items_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "boe_items_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      boe_listings: {
        Row: {
          boe_item_id: number
          created_at: string
          id: number
          listed_at: string
          note: string | null
          price: number
          team_id: number
          updated_at: string | null
        }
        Insert: {
          boe_item_id: number
          created_at?: string
          id?: number
          listed_at?: string
          note?: string | null
          price: number
          team_id: number
          updated_at?: string | null
        }
        Update: {
          boe_item_id?: number
          created_at?: string
          id?: number
          listed_at?: string
          note?: string | null
          price?: number
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "boe_listings_boe_item_id_fkey"
            columns: ["boe_item_id"]
            isOneToOne: false
            referencedRelation: "boe_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boe_listings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      boss_groups: {
        Row: {
          character_id: number | null
          class_spec_id: number | null
          created_at: string
          encounter_id: number
          id: number
          plan: string
          player_id: number
          team_id: number
        }
        Insert: {
          character_id?: number | null
          class_spec_id?: number | null
          created_at?: string
          encounter_id: number
          id?: never
          plan?: string
          player_id: number
          team_id: number
        }
        Update: {
          character_id?: number | null
          class_spec_id?: number | null
          created_at?: string
          encounter_id?: number
          id?: never
          plan?: string
          player_id?: number
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "boss_groups_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boss_groups_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boss_groups_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boss_groups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "boss_groups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "boss_groups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "boss_groups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      boss_setups: {
        Row: {
          encounter_id: number
          kills: number
          raiders: number
          role: string
          updated_at: string
        }
        Insert: {
          encounter_id: number
          kills: number
          raiders: number
          role: string
          updated_at?: string
        }
        Update: {
          encounter_id?: number
          kills?: number
          raiders?: number
          role?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "boss_setups_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
        ]
      }
      character_sim_results: {
        Row: {
          catalyst_from: number | null
          dps_gain: number | null
          encounter_id: number | null
          id: number
          item_level: number
          item_name: string | null
          pct_gain: number
          sim_id: number
          slot: string | null
          wow_item_id: number
        }
        Insert: {
          catalyst_from?: number | null
          dps_gain?: number | null
          encounter_id?: number | null
          id?: never
          item_level: number
          item_name?: string | null
          pct_gain: number
          sim_id: number
          slot?: string | null
          wow_item_id: number
        }
        Update: {
          catalyst_from?: number | null
          dps_gain?: number | null
          encounter_id?: number | null
          id?: never
          item_level?: number
          item_name?: string | null
          pct_gain?: number
          sim_id?: number
          slot?: string | null
          wow_item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "character_sim_results_sim_id_fkey"
            columns: ["sim_id"]
            isOneToOne: false
            referencedRelation: "character_sims"
            referencedColumns: ["id"]
          },
        ]
      }
      character_sims: {
        Row: {
          added_at: string
          added_by: number | null
          class_spec_id: number
          difficulty: string
          fight_length: number | null
          fight_style: string | null
          gear_item_level: number | null
          id: number
          player_id: number
          report_id: string
          simmed_at: string
          source: string
          target_count: number | null
          team_id: number
        }
        Insert: {
          added_at?: string
          added_by?: number | null
          class_spec_id: number
          difficulty: string
          fight_length?: number | null
          fight_style?: string | null
          gear_item_level?: number | null
          id?: never
          player_id: number
          report_id: string
          simmed_at: string
          source: string
          target_count?: number | null
          team_id: number
        }
        Update: {
          added_at?: string
          added_by?: number | null
          class_spec_id?: number
          difficulty?: string
          fight_length?: number | null
          fight_style?: string | null
          gear_item_level?: number | null
          id?: never
          player_id?: number
          report_id?: string
          simmed_at?: string
          source?: string
          target_count?: number | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "character_sims_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_sims_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_sims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "character_sims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "character_sims_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "character_sims_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      character_weeks: {
        Row: {
          best_item_level: number | null
          crests: Json
          crests_at: string | null
          delves: Json
          delves_at: string | null
          embellishments: number | null
          empty_sockets: number | null
          epic_gem: boolean | null
          game_bonus_rolls: Json | null
          game_crests: Json | null
          game_sparks: Json | null
          game_upgrade_caps: Json | null
          game_vault: Json | null
          gear_at: string | null
          item_level: number | null
          missing_enchants: number | null
          mplus_at: string | null
          mplus_rating: number | null
          mplus_runs: Json
          name_realm: string
          name_realm_key: string
          raid_kills: Json
          raids_at: string | null
          sparks_used: number | null
          vault: Json
          vault_at: string | null
          week_of: string
        }
        Insert: {
          best_item_level?: number | null
          crests?: Json
          crests_at?: string | null
          delves?: Json
          delves_at?: string | null
          embellishments?: number | null
          empty_sockets?: number | null
          epic_gem?: boolean | null
          game_bonus_rolls?: Json | null
          game_crests?: Json | null
          game_sparks?: Json | null
          game_upgrade_caps?: Json | null
          game_vault?: Json | null
          gear_at?: string | null
          item_level?: number | null
          missing_enchants?: number | null
          mplus_at?: string | null
          mplus_rating?: number | null
          mplus_runs?: Json
          name_realm: string
          name_realm_key?: string
          raid_kills?: Json
          raids_at?: string | null
          sparks_used?: number | null
          vault?: Json
          vault_at?: string | null
          week_of: string
        }
        Update: {
          best_item_level?: number | null
          crests?: Json
          crests_at?: string | null
          delves?: Json
          delves_at?: string | null
          embellishments?: number | null
          empty_sockets?: number | null
          epic_gem?: boolean | null
          game_bonus_rolls?: Json | null
          game_crests?: Json | null
          game_sparks?: Json | null
          game_upgrade_caps?: Json | null
          game_vault?: Json | null
          gear_at?: string | null
          item_level?: number | null
          missing_enchants?: number | null
          mplus_at?: string | null
          mplus_rating?: number | null
          mplus_runs?: Json
          name_realm?: string
          name_realm_key?: string
          raid_kills?: Json
          raids_at?: string | null
          sparks_used?: number | null
          vault?: Json
          vault_at?: string | null
          week_of?: string
        }
        Relationships: []
      }
      characters: {
        Row: {
          blizzard_id: number
          class_name: string | null
          game: string
          id: number
          item_level: number | null
          level: number | null
          name: string
          name_realm: string | null
          name_realm_key: string | null
          person_id: number
          realm: string | null
          realm_slug: string | null
          ruleset: string | null
          saved_at: string
          spec_name: string | null
          surname: string | null
        }
        Insert: {
          blizzard_id: number
          class_name?: string | null
          game?: string
          id?: never
          item_level?: number | null
          level?: number | null
          name: string
          name_realm?: string | null
          name_realm_key?: string | null
          person_id: number
          realm?: string | null
          realm_slug?: string | null
          ruleset?: string | null
          saved_at?: string
          spec_name?: string | null
          surname?: string | null
        }
        Update: {
          blizzard_id?: number
          class_name?: string | null
          game?: string
          id?: never
          item_level?: number | null
          level?: number | null
          name?: string
          name_realm?: string | null
          name_realm_key?: string | null
          person_id?: number
          realm?: string | null
          realm_slug?: string | null
          ruleset?: string | null
          saved_at?: string
          spec_name?: string | null
          surname?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "characters_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      classes_specs: {
        Row: {
          class: string
          id: number
          role: string | null
          spec: string
        }
        Insert: {
          class: string
          id?: number
          role?: string | null
          spec: string
        }
        Update: {
          class?: string
          id?: number
          role?: string | null
          spec?: string
        }
        Relationships: []
      }
      discord_dm_checks: {
        Row: {
          can_dm: boolean
          checked_at: string
          discord_id: string
        }
        Insert: {
          can_dm: boolean
          checked_at?: string
          discord_id: string
        }
        Update: {
          can_dm?: boolean
          checked_at?: string
          discord_id?: string
        }
        Relationships: []
      }
      discord_find_ticket: {
        Row: {
          channel_id: string
          guild_id: number
          message_id: string | null
          server_id: string
          updated_at: string
          updated_by: number | null
        }
        Insert: {
          channel_id: string
          guild_id: number
          message_id?: string | null
          server_id: string
          updated_at?: string
          updated_by?: number | null
        }
        Update: {
          channel_id?: string
          guild_id?: number
          message_id?: string | null
          server_id?: string
          updated_at?: string
          updated_by?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "discord_find_ticket_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discord_find_ticket_updated_by_fkey"
            columns: ["updated_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_nudges_sent: {
        Row: {
          category: string
          discord_id: string
          sent_at: string
        }
        Insert: {
          category: string
          discord_id: string
          sent_at?: string
        }
        Update: {
          category?: string
          discord_id?: string
          sent_at?: string
        }
        Relationships: []
      }
      discord_post_queue: {
        Row: {
          action: string
          attempts: number
          claimed_at: string | null
          created_at: string
          id: number
          kind: string
          last_error: string | null
          next_try_at: string
          payload: Json
          posted_at: string | null
          status: string
          team_id: number
        }
        Insert: {
          action: string
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          id?: never
          kind: string
          last_error?: string | null
          next_try_at?: string
          payload: Json
          posted_at?: string | null
          status?: string
          team_id: number
        }
        Update: {
          action?: string
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          id?: never
          kind?: string
          last_error?: string | null
          next_try_at?: string
          payload?: Json
          posted_at?: string | null
          status?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "discord_post_queue_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      discord_server_access: {
        Row: {
          person_id: number
          server_id: string
          verified_at: string
        }
        Insert: {
          person_id: number
          server_id: string
          verified_at?: string
        }
        Update: {
          person_id?: number
          server_id?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "discord_server_access_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      forever_raids: {
        Row: {
          id: number
          max_players: number
          name: string
          updated_at: string
        }
        Insert: {
          id: number
          max_players: number
          name: string
          updated_at?: string
        }
        Update: {
          id?: number
          max_players?: number
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      guild_discord_posts: {
        Row: {
          channel_id: string
          guild_id: number
          kind: string
          server_id: string
          updated_at: string
        }
        Insert: {
          channel_id: string
          guild_id: number
          kind: string
          server_id: string
          updated_at?: string
        }
        Update: {
          channel_id?: string
          guild_id?: number
          kind?: string
          server_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_discord_posts_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_grants: {
        Row: {
          created_at: string
          grant_type: string
          guild_id: number
          id: number
          person_id: number
          staff_rank: string | null
        }
        Insert: {
          created_at?: string
          grant_type: string
          guild_id: number
          id?: never
          person_id: number
          staff_rank?: string | null
        }
        Update: {
          created_at?: string
          grant_type?: string
          guild_id?: number
          id?: never
          person_id?: number
          staff_rank?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "guild_grants_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_rank_permissions: {
        Row: {
          guild_id: number
          permission: string
          rank: string
          scope: string
        }
        Insert: {
          guild_id: number
          permission: string
          rank: string
          scope?: string
        }
        Update: {
          guild_id?: number
          permission?: string
          rank?: string
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_rank_permissions_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_rank_permissions_permission_scope_fkey"
            columns: ["permission", "scope"]
            isOneToOne: false
            referencedRelation: "rank_permissions"
            referencedColumns: ["permission", "scope"]
          },
        ]
      }
      guild_ranks: {
        Row: {
          created_at: string
          guild_id: number
          person_id: number
          rank: string
        }
        Insert: {
          created_at?: string
          guild_id: number
          person_id: number
          rank?: string
        }
        Update: {
          created_at?: string
          guild_id?: number
          person_id?: number
          rank?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_ranks_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_ranks_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_recruiters: {
        Row: {
          active: boolean
          code: string
          created_at: string
          guild_id: number
          person_id: number
          updated_at: string
        }
        Insert: {
          active?: boolean
          code?: string
          created_at?: string
          guild_id: number
          person_id: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          guild_id?: number
          person_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "guild_recruiters_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "guild_recruiters_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      guilds: {
        Row: {
          boe_member_rate_pct: number
          boe_payout_floor: number
          boe_payout_pivot: number
          boe_sales: boolean
          created_at: string
          id: number
          name: string
          officer_bios: Json
          realm: string | null
          region: string | null
          url_key: string
        }
        Insert: {
          boe_member_rate_pct?: number
          boe_payout_floor?: number
          boe_payout_pivot?: number
          boe_sales?: boolean
          created_at?: string
          id?: never
          name: string
          officer_bios?: Json
          realm?: string | null
          region?: string | null
          url_key?: string
        }
        Update: {
          boe_member_rate_pct?: number
          boe_payout_floor?: number
          boe_payout_pivot?: number
          boe_sales?: boolean
          created_at?: string
          id?: never
          name?: string
          officer_bios?: Json
          realm?: string | null
          region?: string | null
          url_key?: string
        }
        Relationships: []
      }
      item_bosses: {
        Row: {
          boss: string
          item_id: number
        }
        Insert: {
          boss: string
          item_id: number
        }
        Update: {
          boss?: string
          item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "item_bosses_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      item_preferences: {
        Row: {
          created_at: string
          id: number
          item_id: number
          note: string | null
          player_id: number
          season: string | null
          slot: string | null
          status: string
          synced_bis: boolean
          team_id: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string
          id?: number
          item_id: number
          note?: string | null
          player_id: number
          season?: string | null
          slot?: string | null
          status: string
          synced_bis?: boolean
          team_id: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          item_id?: number
          note?: string | null
          player_id?: number
          season?: string | null
          slot?: string | null
          status?: string
          synced_bis?: boolean
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "item_preferences_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_preferences_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_preferences_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "item_preferences_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "item_preferences_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "item_preferences_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      item_seasons: {
        Row: {
          item_id: number
          season: string
        }
        Insert: {
          item_id: number
          season: string
        }
        Update: {
          item_id?: number
          season?: string
        }
        Relationships: [
          {
            foreignKeyName: "item_seasons_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_seasons_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      items: {
        Row: {
          armor_type: string | null
          crafting_profession: string | null
          drops_myth_top: boolean
          dungeon: string | null
          expansion: string | null
          has_effect: boolean | null
          has_socket: boolean | null
          icon: string | null
          id: number
          is_boe: boolean
          is_placeholder: boolean
          is_ptr: boolean
          main_stats: Json | null
          name: string
          secondary_stats: Json | null
          slot: string
          sort_id: number | null
          source: string
          wcl_zone_id: number | null
          weapon_subtype: string | null
          wear_needs_profession: boolean | null
          wow_item_id: number | null
        }
        Insert: {
          armor_type?: string | null
          crafting_profession?: string | null
          drops_myth_top?: boolean
          dungeon?: string | null
          expansion?: string | null
          has_effect?: boolean | null
          has_socket?: boolean | null
          icon?: string | null
          id?: number
          is_boe?: boolean
          is_placeholder?: boolean
          is_ptr?: boolean
          main_stats?: Json | null
          name: string
          secondary_stats?: Json | null
          slot: string
          sort_id?: number | null
          source?: string
          wcl_zone_id?: number | null
          weapon_subtype?: string | null
          wear_needs_profession?: boolean | null
          wow_item_id?: number | null
        }
        Update: {
          armor_type?: string | null
          crafting_profession?: string | null
          drops_myth_top?: boolean
          dungeon?: string | null
          expansion?: string | null
          has_effect?: boolean | null
          has_socket?: boolean | null
          icon?: string | null
          id?: number
          is_boe?: boolean
          is_placeholder?: boolean
          is_ptr?: boolean
          main_stats?: Json | null
          name?: string
          secondary_stats?: Json | null
          slot?: string
          sort_id?: number | null
          source?: string
          wcl_zone_id?: number | null
          weapon_subtype?: string | null
          wear_needs_profession?: boolean | null
          wow_item_id?: number | null
        }
        Relationships: []
      }
      main_swap_requests: {
        Row: {
          approved_player_id: number | null
          character_id: number | null
          class_spec_id: number | null
          from_player_id: number
          id: number
          name_realm: string
          note: string | null
          officer_note: string | null
          person_id: number
          requested_at: string
          reviewed_at: string | null
          reviewed_by: number | null
          status: string
          team_id: number
        }
        Insert: {
          approved_player_id?: number | null
          character_id?: number | null
          class_spec_id?: number | null
          from_player_id: number
          id?: never
          name_realm: string
          note?: string | null
          officer_note?: string | null
          person_id: number
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: number | null
          status?: string
          team_id: number
        }
        Update: {
          approved_player_id?: number | null
          character_id?: number | null
          class_spec_id?: number | null
          from_player_id?: number
          id?: never
          name_realm?: string
          note?: string | null
          officer_note?: string | null
          person_id?: number
          requested_at?: string
          reviewed_at?: string | null
          reviewed_by?: number | null
          status?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "main_swap_requests_approved_player_id_fkey"
            columns: ["approved_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_swap_requests_approved_player_id_fkey"
            columns: ["approved_player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "main_swap_requests_approved_player_id_fkey"
            columns: ["approved_player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "main_swap_requests_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_swap_requests_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_swap_requests_from_player_id_fkey"
            columns: ["from_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_swap_requests_from_player_id_fkey"
            columns: ["from_player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "main_swap_requests_from_player_id_fkey"
            columns: ["from_player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "main_swap_requests_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_swap_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "main_swap_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      mplus_dungeons: {
        Row: {
          dungeon_id: number
          name: string
        }
        Insert: {
          dungeon_id: number
          name: string
        }
        Update: {
          dungeon_id?: number
          name?: string
        }
        Relationships: []
      }
      mplus_exclusion_requests: {
        Row: {
          id: number
          officer_notes: string | null
          player_id: number
          raiderio_url: string | null
          reason: string | null
          status: string
          submitted_at: string
          team_id: number
          updated_at: string | null
        }
        Insert: {
          id?: number
          officer_notes?: string | null
          player_id: number
          raiderio_url?: string | null
          reason?: string | null
          status?: string
          submitted_at?: string
          team_id: number
          updated_at?: string | null
        }
        Update: {
          id?: number
          officer_notes?: string | null
          player_id?: number
          raiderio_url?: string | null
          reason?: string | null
          status?: string
          submitted_at?: string
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mplus_exclusion_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mplus_exclusion_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "mplus_exclusion_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "mplus_exclusion_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      mplus_group_members: {
        Row: {
          created_at: string
          group_id: number
          player_id: number
          remind_minutes: number | null
          reminded_at: string | null
          role: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          group_id: number
          player_id: number
          remind_minutes?: number | null
          reminded_at?: string | null
          role: string
          status: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          group_id?: number
          player_id?: number
          remind_minutes?: number | null
          reminded_at?: string | null
          role?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mplus_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "mplus_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mplus_group_members_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mplus_group_members_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "mplus_group_members_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
        ]
      }
      mplus_group_posts: {
        Row: {
          channel_id: string
          group_id: number
          message_id: string
          refresh_at: string | null
        }
        Insert: {
          channel_id: string
          group_id: number
          message_id: string
          refresh_at?: string | null
        }
        Update: {
          channel_id?: string
          group_id?: number
          message_id?: string
          refresh_at?: string | null
        }
        Relationships: []
      }
      mplus_groups: {
        Row: {
          armor_type: string | null
          created_at: string
          dungeon_id: number | null
          id: number
          key_max: number | null
          key_min: number
          leader_player_id: number
          need_dps: number
          need_healer: number
          need_tank: number
          note: string | null
          starts_at: string
          team_id: number
          updated_at: string
        }
        Insert: {
          armor_type?: string | null
          created_at?: string
          dungeon_id?: number | null
          id?: number
          key_max?: number | null
          key_min: number
          leader_player_id: number
          need_dps?: number
          need_healer?: number
          need_tank?: number
          note?: string | null
          starts_at: string
          team_id: number
          updated_at?: string
        }
        Update: {
          armor_type?: string | null
          created_at?: string
          dungeon_id?: number | null
          id?: number
          key_max?: number | null
          key_min?: number
          leader_player_id?: number
          need_dps?: number
          need_healer?: number
          need_tank?: number
          note?: string | null
          starts_at?: string
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "mplus_groups_dungeon_id_fkey"
            columns: ["dungeon_id"]
            isOneToOne: false
            referencedRelation: "mplus_dungeons"
            referencedColumns: ["dungeon_id"]
          },
          {
            foreignKeyName: "mplus_groups_leader_player_id_fkey"
            columns: ["leader_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "mplus_groups_leader_player_id_fkey"
            columns: ["leader_player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "mplus_groups_leader_player_id_fkey"
            columns: ["leader_player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "mplus_groups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      names: {
        Row: {
          claim_removed_member_id: number | null
          claimed_player_ids: number[] | null
          created_at: string
          id: number
          label: string
          role: string | null
          team_id: number
          team_member_id: number | null
        }
        Insert: {
          claim_removed_member_id?: number | null
          claimed_player_ids?: number[] | null
          created_at?: string
          id?: never
          label: string
          role?: string | null
          team_id: number
          team_member_id?: number | null
        }
        Update: {
          claim_removed_member_id?: number | null
          claimed_player_ids?: number[] | null
          created_at?: string
          id?: never
          label?: string
          role?: string | null
          team_id?: number
          team_member_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "names_claim_removed_member_id_fkey"
            columns: ["claim_removed_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "names_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "names_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: true
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      news_posts: {
        Row: {
          body: string
          category: string
          cover_caption: string | null
          cover_path: string | null
          created_at: string
          id: number
          pinned: boolean
          published_at: string | null
          slug: string
          summary: string
          title: string
          updated_at: string
          version: string | null
          written_by: number | null
        }
        Insert: {
          body?: string
          category: string
          cover_caption?: string | null
          cover_path?: string | null
          created_at?: string
          id?: number
          pinned?: boolean
          published_at?: string | null
          slug: string
          summary: string
          title: string
          updated_at?: string
          version?: string | null
          written_by?: number | null
        }
        Update: {
          body?: string
          category?: string
          cover_caption?: string | null
          cover_path?: string | null
          created_at?: string
          id?: number
          pinned?: boolean
          published_at?: string | null
          slug?: string
          summary?: string
          title?: string
          updated_at?: string
          version?: string | null
          written_by?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "news_posts_written_by_fkey"
            columns: ["written_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      notifications: {
        Row: {
          created_at: string
          id: number
          message: string
          player_id: number
          read: boolean
          team_id: number
        }
        Insert: {
          created_at?: string
          id?: number
          message: string
          player_id: number
          read?: boolean
          team_id: number
        }
        Update: {
          created_at?: string
          id?: number
          message?: string
          player_id?: number
          read?: boolean
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "notifications_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notifications_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "notifications_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "notifications_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      people: {
        Row: {
          auth_user_id: string | null
          created_at: string
          discord_id: string | null
          id: number
        }
        Insert: {
          auth_user_id?: string | null
          created_at?: string
          discord_id?: string | null
          id?: never
        }
        Update: {
          auth_user_id?: string | null
          created_at?: string
          discord_id?: string | null
          id?: never
        }
        Relationships: []
      }
      player_equipped_gear: {
        Row: {
          bonus_list: number[] | null
          crafted: boolean
          embellished: boolean
          enchantment_id: number | null
          equipment_slot: string
          gem_wow_item_ids: number[]
          id: number
          item_level: number | null
          player_id: number
          synced_at: string
          team_id: number
          track: string | null
          upgrade_max: number | null
          upgrade_rank: number | null
          wow_item_id: number | null
        }
        Insert: {
          bonus_list?: number[] | null
          crafted?: boolean
          embellished?: boolean
          enchantment_id?: number | null
          equipment_slot: string
          gem_wow_item_ids?: number[]
          id?: number
          item_level?: number | null
          player_id: number
          synced_at?: string
          team_id: number
          track?: string | null
          upgrade_max?: number | null
          upgrade_rank?: number | null
          wow_item_id?: number | null
        }
        Update: {
          bonus_list?: number[] | null
          crafted?: boolean
          embellished?: boolean
          enchantment_id?: number | null
          equipment_slot?: string
          gem_wow_item_ids?: number[]
          id?: number
          item_level?: number | null
          player_id?: number
          synced_at?: string
          team_id?: number
          track?: string | null
          upgrade_max?: number | null
          upgrade_rank?: number | null
          wow_item_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "player_equipped_gear_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_equipped_gear_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_equipped_gear_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_equipped_gear_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      player_officer_notes: {
        Row: {
          archived_reason: string | null
          archived_reason_detail: string | null
          officer_notes: string | null
          player_id: number
          team_id: number
          updated_at: string
        }
        Insert: {
          archived_reason?: string | null
          archived_reason_detail?: string | null
          officer_notes?: string | null
          player_id: number
          team_id: number
          updated_at?: string
        }
        Update: {
          archived_reason?: string | null
          archived_reason_detail?: string | null
          officer_notes?: string | null
          player_id?: number
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_officer_notes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_officer_notes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_officer_notes_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_officer_notes_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      player_wcl_season_perf: {
        Row: {
          best_perf_avg: number | null
          fetched_at: string
          id: number
          median_perf_avg: number | null
          player_id: number
          season: string
          team_id: number
        }
        Insert: {
          best_perf_avg?: number | null
          fetched_at?: string
          id?: never
          median_perf_avg?: number | null
          player_id: number
          season: string
          team_id: number
        }
        Update: {
          best_perf_avg?: number | null
          fetched_at?: string
          id?: never
          median_perf_avg?: number | null
          player_id?: number
          season?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "player_wcl_season_perf_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_wcl_season_perf_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_wcl_season_perf_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "player_wcl_season_perf_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "player_wcl_season_perf_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          archived_at: string | null
          bis_allowed: boolean
          bis_link: string | null
          bis_link_updated_at: string | null
          bonus_roll_encounter_id: number | null
          class_spec_id: number | null
          id: number
          is_backup_healer: boolean
          is_backup_tank: boolean
          is_bench: boolean
          is_trial: boolean
          join_date: string | null
          loot_only: boolean
          m_plus_excluded: boolean
          m_plus_note: string | null
          name_id: number | null
          name_realm: string
          name_realm_key: string | null
          nickname: string | null
          team_id: number
          team_member_id: number | null
          tier_pieces_equipped: number | null
          tier_pieces_synced_at: string | null
          updated_at: string | null
          url_code: string
          wishlist_allowed: boolean
        }
        Insert: {
          archived_at?: string | null
          bis_allowed?: boolean
          bis_link?: string | null
          bis_link_updated_at?: string | null
          bonus_roll_encounter_id?: number | null
          class_spec_id?: number | null
          id?: number
          is_backup_healer?: boolean
          is_backup_tank?: boolean
          is_bench?: boolean
          is_trial?: boolean
          join_date?: string | null
          loot_only?: boolean
          m_plus_excluded?: boolean
          m_plus_note?: string | null
          name_id?: number | null
          name_realm: string
          name_realm_key?: string | null
          nickname?: string | null
          team_id: number
          team_member_id?: number | null
          tier_pieces_equipped?: number | null
          tier_pieces_synced_at?: string | null
          updated_at?: string | null
          url_code?: string
          wishlist_allowed?: boolean
        }
        Update: {
          archived_at?: string | null
          bis_allowed?: boolean
          bis_link?: string | null
          bis_link_updated_at?: string | null
          bonus_roll_encounter_id?: number | null
          class_spec_id?: number | null
          id?: number
          is_backup_healer?: boolean
          is_backup_tank?: boolean
          is_bench?: boolean
          is_trial?: boolean
          join_date?: string | null
          loot_only?: boolean
          m_plus_excluded?: boolean
          m_plus_note?: string | null
          name_id?: number | null
          name_realm?: string
          name_realm_key?: string | null
          nickname?: string | null
          team_id?: number
          team_member_id?: number | null
          tier_pieces_equipped?: number | null
          tier_pieces_synced_at?: string | null
          updated_at?: string | null
          url_code?: string
          wishlist_allowed?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "players_bonus_roll_encounter_id_fkey"
            columns: ["bonus_roll_encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "players_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "players_name_id_fkey"
            columns: ["name_id", "team_id"]
            isOneToOne: false
            referencedRelation: "names"
            referencedColumns: ["id", "team_id"]
          },
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "players_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_conflict_dismissals: {
        Row: {
          boss: string
          dismissed_at: string
          dismissed_by: string | null
          id: number
          player_id: number | null
          season: string
          team_id: number
          track: string
        }
        Insert: {
          boss: string
          dismissed_at?: string
          dismissed_by?: string | null
          id?: number
          player_id?: number | null
          season: string
          team_id: number
          track: string
        }
        Update: {
          boss?: string
          dismissed_at?: string
          dismissed_by?: string | null
          id?: number
          player_id?: number | null
          season?: string
          team_id?: number
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_conflict_dismissals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_conflict_dismissals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_conflict_dismissals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_conflict_dismissals_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_conflict_dismissals_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order: {
        Row: {
          id: number
          item_id: number
          player_id: number
          rank: number
          season: string
          team_id: number
          track: string
          updated_at: string | null
        }
        Insert: {
          id?: number
          item_id: number
          player_id: number
          rank: number
          season: string
          team_id: number
          track: string
          updated_at?: string | null
        }
        Update: {
          id?: number
          item_id?: number
          player_id?: number
          rank?: number
          season?: string
          team_id?: number
          track?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_confirmed_empty: {
        Row: {
          item_id: number
          marked_at: string
          season: string
          team_id: number
          track: string
        }
        Insert: {
          item_id: number
          marked_at?: string
          season: string
          team_id: number
          track: string
        }
        Update: {
          item_id?: number
          marked_at?: string
          season?: string
          team_id?: number
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_confirmed_empty_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_confirmed_empty_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_confirmed_empty_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_stale_dismissals: {
        Row: {
          dismissed_at: string
          dismissed_by: string | null
          id: number
          item_id: number
          player_id: number | null
          season: string
          team_id: number
        }
        Insert: {
          dismissed_at?: string
          dismissed_by?: string | null
          id?: number
          item_id: number
          player_id?: number | null
          season: string
          team_id: number
        }
        Update: {
          dismissed_at?: string
          dismissed_by?: string | null
          id?: number
          item_id?: number
          player_id?: number | null
          season?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "priority_stale_dismissals_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_stale_dismissals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_stale_dismissals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_stale_dismissals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_stale_dismissals_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_stale_dismissals_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_encounters: {
        Row: {
          cap: number | null
          id: number
          name: string
          sort_index: number
          wcl_encounter_id: number
          zone_id: number
        }
        Insert: {
          cap?: number | null
          id?: number
          name: string
          sort_index?: number
          wcl_encounter_id: number
          zone_id: number
        }
        Update: {
          cap?: number | null
          id?: number
          name?: string
          sort_index?: number
          wcl_encounter_id?: number
          zone_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_encounters_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "raid_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_night_bosses: {
        Row: {
          confirmed_at: string | null
          confirmed_by: number | null
          created_at: string
          encounter_id: number
          id: number
          order_saved_at: string | null
          plan: string
          position: number
          raid_date: string
          skipped: boolean
          skipped_for_kill_id: number | null
          team_id: number
        }
        Insert: {
          confirmed_at?: string | null
          confirmed_by?: number | null
          created_at?: string
          encounter_id: number
          id?: never
          order_saved_at?: string | null
          plan?: string
          position: number
          raid_date: string
          skipped?: boolean
          skipped_for_kill_id?: number | null
          team_id: number
        }
        Update: {
          confirmed_at?: string | null
          confirmed_by?: number | null
          created_at?: string
          encounter_id?: number
          id?: never
          order_saved_at?: string | null
          plan?: string
          position?: number
          raid_date?: string
          skipped?: boolean
          skipped_for_kill_id?: number | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_night_bosses_confirmed_by_fkey"
            columns: ["confirmed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_bosses_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_bosses_skipped_for_kill_id_fkey"
            columns: ["skipped_for_kill_id"]
            isOneToOne: false
            referencedRelation: "team_raid_kills"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_bosses_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_night_lineups: {
        Row: {
          character_id: number | null
          class_spec_id: number | null
          created_at: string
          encounter_id: number
          id: number
          plan: string
          player_id: number
          raid_date: string
          team_id: number
        }
        Insert: {
          character_id?: number | null
          class_spec_id?: number | null
          created_at?: string
          encounter_id: number
          id?: never
          plan?: string
          player_id: number
          raid_date: string
          team_id: number
        }
        Update: {
          character_id?: number | null
          class_spec_id?: number | null
          created_at?: string
          encounter_id?: number
          id?: never
          plan?: string
          player_id?: number
          raid_date?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_night_lineups_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_lineups_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_lineups_night_boss_fkey"
            columns: ["team_id", "raid_date", "encounter_id", "plan"]
            isOneToOne: false
            referencedRelation: "raid_night_bosses"
            referencedColumns: ["team_id", "raid_date", "encounter_id", "plan"]
          },
          {
            foreignKeyName: "raid_night_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "raid_night_lineups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
        ]
      }
      raid_night_participation: {
        Row: {
          created_at: string
          encounter_id: number
          id: number
          plan: string
          player_id: number
          raid_date: string
          team_id: number
        }
        Insert: {
          created_at?: string
          encounter_id: number
          id?: never
          plan?: string
          player_id: number
          raid_date: string
          team_id: number
        }
        Update: {
          created_at?: string
          encounter_id?: number
          id?: never
          plan?: string
          player_id?: number
          raid_date?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_night_participation_night_boss_fkey"
            columns: ["team_id", "raid_date", "encounter_id", "plan"]
            isOneToOne: false
            referencedRelation: "raid_night_bosses"
            referencedColumns: ["team_id", "raid_date", "encounter_id", "plan"]
          },
          {
            foreignKeyName: "raid_night_participation_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_night_participation_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "raid_night_participation_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
        ]
      }
      raid_night_titles: {
        Row: {
          raid_date: string
          team_id: number
          title: string
          updated_at: string
        }
        Insert: {
          raid_date: string
          team_id: number
          title: string
          updated_at?: string
        }
        Update: {
          raid_date?: string
          team_id?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "raid_night_titles_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_rsvp_reminders_sent: {
        Row: {
          checkpoint: string
          id: number
          player_id: number
          raid_date: string
          sent_at: string
          team_id: number
        }
        Insert: {
          checkpoint: string
          id?: number
          player_id: number
          raid_date: string
          sent_at?: string
          team_id: number
        }
        Update: {
          checkpoint?: string
          id?: number
          player_id?: number
          raid_date?: string
          sent_at?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_rsvp_reminders_sent_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_rsvp_reminders_sent_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "raid_rsvp_reminders_sent_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "raid_rsvp_reminders_sent_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_rsvps: {
        Row: {
          created_at: string
          id: number
          note: string | null
          player_id: number
          raid_date: string
          status: string
          team_id: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: number
          note?: string | null
          player_id: number
          raid_date: string
          status: string
          team_id: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: number
          note?: string | null
          player_id?: number
          raid_date?: string
          status?: string
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "raid_rsvps_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_rsvps_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "raid_rsvps_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "raid_rsvps_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_schedule: {
        Row: {
          active: boolean
          created_at: string
          difficulty: string | null
          duration_minutes: number
          forever_raid_id: number | null
          id: number
          is_optional: boolean
          raid_size: number | null
          start_time: string
          team_id: number
          timezone: string
          title: string | null
          weekday: number
        }
        Insert: {
          active?: boolean
          created_at?: string
          difficulty?: string | null
          duration_minutes?: number
          forever_raid_id?: number | null
          id?: number
          is_optional?: boolean
          raid_size?: number | null
          start_time: string
          team_id: number
          timezone?: string
          title?: string | null
          weekday: number
        }
        Update: {
          active?: boolean
          created_at?: string
          difficulty?: string | null
          duration_minutes?: number
          forever_raid_id?: number | null
          id?: number
          is_optional?: boolean
          raid_size?: number | null
          start_time?: string
          team_id?: number
          timezone?: string
          title?: string | null
          weekday?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_schedule_forever_raid_id_fkey"
            columns: ["forever_raid_id"]
            isOneToOne: false
            referencedRelation: "forever_raids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_schedule_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_schedule_exceptions: {
        Row: {
          created_at: string
          created_by: number | null
          difficulty: string | null
          duration_minutes: number | null
          exception_type: string
          forever_raid_id: number | null
          id: number
          is_optional: boolean
          note: string | null
          raid_date: string
          raid_size: number | null
          start_time: string | null
          team_id: number
        }
        Insert: {
          created_at?: string
          created_by?: number | null
          difficulty?: string | null
          duration_minutes?: number | null
          exception_type: string
          forever_raid_id?: number | null
          id?: number
          is_optional?: boolean
          note?: string | null
          raid_date: string
          raid_size?: number | null
          start_time?: string | null
          team_id: number
        }
        Update: {
          created_at?: string
          created_by?: number | null
          difficulty?: string | null
          duration_minutes?: number | null
          exception_type?: string
          forever_raid_id?: number | null
          id?: number
          is_optional?: boolean
          note?: string | null
          raid_date?: string
          raid_size?: number | null
          start_time?: string | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_schedule_exceptions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_schedule_exceptions_forever_raid_id_fkey"
            columns: ["forever_raid_id"]
            isOneToOne: false
            referencedRelation: "forever_raids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "raid_schedule_exceptions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_signup_sheets: {
        Row: {
          channel_id: string | null
          finished_at: string | null
          id: number
          message_id: string | null
          raid_date: string
          team_id: number
          updated_at: string
        }
        Insert: {
          channel_id?: string | null
          finished_at?: string | null
          id?: number
          message_id?: string | null
          raid_date: string
          team_id: number
          updated_at?: string
        }
        Update: {
          channel_id?: string | null
          finished_at?: string | null
          id?: number
          message_id?: string | null
          raid_date?: string
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "raid_signup_sheets_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      raid_zones: {
        Row: {
          id: number
          is_mini_raid: boolean
          name: string
          season: string
          sort_index: number
          wcl_zone_id: number
        }
        Insert: {
          id?: number
          is_mini_raid?: boolean
          name: string
          season: string
          sort_index?: number
          wcl_zone_id: number
        }
        Update: {
          id?: number
          is_mini_raid?: boolean
          name?: string
          season?: string
          sort_index?: number
          wcl_zone_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "raid_zones_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      rank_permissions: {
        Row: {
          default_ranks: string[]
          permission: string
          position: number
          scope: string
        }
        Insert: {
          default_ranks: string[]
          permission: string
          position: number
          scope: string
        }
        Update: {
          default_ranks?: string[]
          permission?: string
          position?: number
          scope?: string
        }
        Relationships: []
      }
      rclc_loot: {
        Row: {
          awarded_at: string
          boss: string | null
          dedupe_key: string | null
          id: number
          item_id: number | null
          player_id: number | null
          rclc_id: string | null
          response: string | null
          season: string | null
          team_id: number
          track: string | null
        }
        Insert: {
          awarded_at?: string
          boss?: string | null
          dedupe_key?: string | null
          id?: number
          item_id?: number | null
          player_id?: number | null
          rclc_id?: string | null
          response?: string | null
          season?: string | null
          team_id: number
          track?: string | null
        }
        Update: {
          awarded_at?: string
          boss?: string | null
          dedupe_key?: string | null
          id?: number
          item_id?: number | null
          player_id?: number | null
          rclc_id?: string | null
          response?: string | null
          season?: string | null
          team_id?: number
          track?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loot_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loot_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "loot_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "loot_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "loot_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rclc_loot_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      recruit_applications: {
        Row: {
          answers: Json
          applicant_last_message_at: string | null
          applied_at: string
          character_id: number | null
          class_name: string | null
          closed_at: string | null
          discord_channel_id: string | null
          discord_officer_message_id: string | null
          discord_thread_id: string | null
          id: number
          item_level: number | null
          logs_best_average: number | null
          logs_median_average: number | null
          mplus_score: number | null
          mythic_bosses_killed: number | null
          name_realm: string
          officers_last_message_at: string | null
          other_specs: string[]
          person_id: number | null
          recruiter_code: string | null
          recruiter_person_id: number | null
          sent_by: string
          sent_by_name: string | null
          source: string
          spec_name: string | null
          status: string
          team_id: number
          ticket_closed_at: string | null
          ticket_deleted_at: string | null
          ticket_save_failures: number
          ticket_saved_at: string | null
          time_zone: string | null
          trial_ends_on: string | null
          trial_player_id: number | null
          trial_starts_on: string | null
          trial_team_member_id: number | null
        }
        Insert: {
          answers?: Json
          applicant_last_message_at?: string | null
          applied_at?: string
          character_id?: number | null
          class_name?: string | null
          closed_at?: string | null
          discord_channel_id?: string | null
          discord_officer_message_id?: string | null
          discord_thread_id?: string | null
          id?: never
          item_level?: number | null
          logs_best_average?: number | null
          logs_median_average?: number | null
          mplus_score?: number | null
          mythic_bosses_killed?: number | null
          name_realm: string
          officers_last_message_at?: string | null
          other_specs?: string[]
          person_id?: number | null
          recruiter_code?: string | null
          recruiter_person_id?: number | null
          sent_by?: string
          sent_by_name?: string | null
          source: string
          spec_name?: string | null
          status?: string
          team_id: number
          ticket_closed_at?: string | null
          ticket_deleted_at?: string | null
          ticket_save_failures?: number
          ticket_saved_at?: string | null
          time_zone?: string | null
          trial_ends_on?: string | null
          trial_player_id?: number | null
          trial_starts_on?: string | null
          trial_team_member_id?: number | null
        }
        Update: {
          answers?: Json
          applicant_last_message_at?: string | null
          applied_at?: string
          character_id?: number | null
          class_name?: string | null
          closed_at?: string | null
          discord_channel_id?: string | null
          discord_officer_message_id?: string | null
          discord_thread_id?: string | null
          id?: never
          item_level?: number | null
          logs_best_average?: number | null
          logs_median_average?: number | null
          mplus_score?: number | null
          mythic_bosses_killed?: number | null
          name_realm?: string
          officers_last_message_at?: string | null
          other_specs?: string[]
          person_id?: number | null
          recruiter_code?: string | null
          recruiter_person_id?: number | null
          sent_by?: string
          sent_by_name?: string | null
          source?: string
          spec_name?: string | null
          status?: string
          team_id?: number
          ticket_closed_at?: string | null
          ticket_deleted_at?: string | null
          ticket_save_failures?: number
          ticket_saved_at?: string | null
          time_zone?: string | null
          trial_ends_on?: string | null
          trial_player_id?: number | null
          trial_starts_on?: string | null
          trial_team_member_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "recruit_applications_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_applications_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_applications_recruiter_person_id_fkey"
            columns: ["recruiter_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_applications_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_recruiting"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "recruit_applications_trial_player_id_fkey"
            columns: ["trial_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_applications_trial_player_id_fkey"
            columns: ["trial_player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "recruit_applications_trial_player_id_fkey"
            columns: ["trial_player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "recruit_applications_trial_team_member_id_fkey"
            columns: ["trial_team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_events: {
        Row: {
          actor_person_id: number | null
          application_id: number
          created_at: string
          detail: string | null
          id: number
          kind: string
        }
        Insert: {
          actor_person_id?: number | null
          application_id: number
          created_at?: string
          detail?: string | null
          id?: never
          kind: string
        }
        Update: {
          actor_person_id?: number | null
          application_id?: number
          created_at?: string
          detail?: string | null
          id?: never
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_events_actor_person_id_fkey"
            columns: ["actor_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_events_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "recruit_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_messages: {
        Row: {
          application_id: number
          attachments: Json
          author_discord_id: string | null
          author_name: string
          body: string
          discord_message_id: string
          id: number
          in_officer_thread: boolean
          sent_at: string
        }
        Insert: {
          application_id: number
          attachments?: Json
          author_discord_id?: string | null
          author_name: string
          body?: string
          discord_message_id: string
          id?: never
          in_officer_thread?: boolean
          sent_at: string
        }
        Update: {
          application_id?: number
          attachments?: Json
          author_discord_id?: string | null
          author_name?: string
          body?: string
          discord_message_id?: string
          id?: never
          in_officer_thread?: boolean
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_messages_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "recruit_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_notes: {
        Row: {
          application_id: number
          author_person_id: number | null
          body: string
          created_at: string
          id: number
          source: string
        }
        Insert: {
          application_id: number
          author_person_id?: number | null
          body: string
          created_at?: string
          id?: never
          source: string
        }
        Update: {
          application_id?: number
          author_person_id?: number | null
          body?: string
          created_at?: string
          id?: never
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_notes_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "recruit_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recruit_notes_author_person_id_fkey"
            columns: ["author_person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      recruit_reminders_sent: {
        Row: {
          application_id: number
          due_for: string
          id: number
          reminder: string
          sent_at: string
        }
        Insert: {
          application_id: number
          due_for: string
          id?: never
          reminder: string
          sent_at?: string
        }
        Update: {
          application_id?: number
          due_for?: string
          id?: never
          reminder?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "recruit_reminders_sent_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: false
            referencedRelation: "recruit_applications"
            referencedColumns: ["id"]
          },
        ]
      }
      removal_reasons: {
        Row: {
          detail: string | null
          id: number
          player_id: number | null
          reason: string
          removed_at: string
          removed_by: number | null
          team_id: number
          team_member_id: number | null
        }
        Insert: {
          detail?: string | null
          id?: never
          player_id?: number | null
          reason: string
          removed_at?: string
          removed_by?: number | null
          team_id: number
          team_member_id?: number | null
        }
        Update: {
          detail?: string | null
          id?: never
          player_id?: number | null
          reason?: string
          removed_at?: string
          removed_by?: number | null
          team_id?: number
          team_member_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "removal_reasons_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "removal_reasons_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "removal_reasons_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "removal_reasons_removed_by_fkey"
            columns: ["removed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "removal_reasons_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "removal_reasons_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      retired_url_keys: {
        Row: {
          guild_id: number
          id: number
          retired_at: string
          team_id: number | null
          url_key: string
        }
        Insert: {
          guild_id: number
          id?: never
          retired_at?: string
          team_id?: number | null
          url_key: string
        }
        Update: {
          guild_id?: number
          id?: never
          retired_at?: string
          team_id?: number | null
          url_key?: string
        }
        Relationships: [
          {
            foreignKeyName: "retired_url_keys_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "retired_url_keys_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      scoring: {
        Row: {
          attendance_pct: number | null
          attendance_score: number | null
          best_score: number | null
          id: number
          performance_score: number | null
          player_id: number
          recent_score: number | null
          season: string
          team_id: number
          trend_score: number | null
          updated_at: string | null
        }
        Insert: {
          attendance_pct?: number | null
          attendance_score?: number | null
          best_score?: number | null
          id?: number
          performance_score?: number | null
          player_id: number
          recent_score?: number | null
          season: string
          team_id: number
          trend_score?: number | null
          updated_at?: string | null
        }
        Update: {
          attendance_pct?: number | null
          attendance_score?: number | null
          best_score?: number | null
          id?: number
          performance_score?: number | null
          player_id?: number
          recent_score?: number | null
          season?: string
          team_id?: number
          trend_score?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "scoring_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "scoring_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "scoring_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "scoring_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "scoring_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      season_crests: {
        Row: {
          capped: boolean
          caps_lifted_on: string | null
          currency_id: number | null
          first_week: string | null
          name: string
          season: string
          statistic_id: number | null
          track: string
          uncapped_sources: string[]
          weekly_increase: number | null
        }
        Insert: {
          capped: boolean
          caps_lifted_on?: string | null
          currency_id?: number | null
          first_week?: string | null
          name: string
          season: string
          statistic_id?: number | null
          track: string
          uncapped_sources?: string[]
          weekly_increase?: number | null
        }
        Update: {
          capped?: boolean
          caps_lifted_on?: string | null
          currency_id?: number | null
          first_week?: string | null
          name?: string
          season?: string
          statistic_id?: number | null
          track?: string
          uncapped_sources?: string[]
          weekly_increase?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "season_crests_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_enchant_slots: {
        Row: {
          counts_from: string | null
          season: string
          slot: string
        }
        Insert: {
          counts_from?: string | null
          season: string
          slot: string
        }
        Update: {
          counts_from?: string | null
          season?: string
          slot?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_enchant_slots_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_enchants: {
        Row: {
          enchantment_id: number
          name: string
          season: string
          slot: string
          tertiary: boolean
          top_rank: boolean
        }
        Insert: {
          enchantment_id: number
          name: string
          season: string
          slot: string
          tertiary: boolean
          top_rank: boolean
        }
        Update: {
          enchantment_id?: number
          name?: string
          season?: string
          slot?: string
          tertiary?: boolean
          top_rank?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "season_enchants_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_gems: {
        Row: {
          epic: boolean
          name: string
          season: string
          top_rank: boolean
          wow_item_id: number
        }
        Insert: {
          epic: boolean
          name: string
          season: string
          top_rank: boolean
          wow_item_id: number
        }
        Update: {
          epic?: boolean
          name?: string
          season?: string
          top_rank?: boolean
          wow_item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "season_gems_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_mplus_dungeons: {
        Row: {
          dungeon_id: number
          season: string
        }
        Insert: {
          dungeon_id: number
          season: string
        }
        Update: {
          dungeon_id?: number
          season?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_mplus_dungeons_dungeon_id_fkey"
            columns: ["dungeon_id"]
            isOneToOne: false
            referencedRelation: "mplus_dungeons"
            referencedColumns: ["dungeon_id"]
          },
          {
            foreignKeyName: "season_mplus_dungeons_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_raid_bosses: {
        Row: {
          encounter_id: number
          instance_id: number
          name: string
          season: string
          sort_order: number
        }
        Insert: {
          encounter_id: number
          instance_id: number
          name: string
          season: string
          sort_order: number
        }
        Update: {
          encounter_id?: number
          instance_id?: number
          name?: string
          season?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "season_raid_bosses_season_instance_id_fkey"
            columns: ["season", "instance_id"]
            isOneToOne: false
            referencedRelation: "season_vault_raids"
            referencedColumns: ["season", "instance_id"]
          },
        ]
      }
      season_signups: {
        Row: {
          approved_player_id: number | null
          auth_user_id: string | null
          character_id: number | null
          class_spec_id: number | null
          id: number
          is_backup_healer: boolean
          is_backup_tank: boolean
          is_trial: boolean | null
          main_swap: boolean
          off_specs: string | null
          officer_notice_pending: boolean
          person_id: number | null
          player_note: string | null
          reviewed_at: string | null
          reviewed_by: number | null
          season: string | null
          signup_name_realm: string
          signup_officer_note: string | null
          status: string
          submitted_at: string
          swap_class_spec_id: number | null
          swap_from_name_realm: string | null
          team_id: number
          updated_at: string | null
        }
        Insert: {
          approved_player_id?: number | null
          auth_user_id?: string | null
          character_id?: number | null
          class_spec_id?: number | null
          id?: number
          is_backup_healer?: boolean
          is_backup_tank?: boolean
          is_trial?: boolean | null
          main_swap?: boolean
          off_specs?: string | null
          officer_notice_pending?: boolean
          person_id?: number | null
          player_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: number | null
          season?: string | null
          signup_name_realm: string
          signup_officer_note?: string | null
          status?: string
          submitted_at?: string
          swap_class_spec_id?: number | null
          swap_from_name_realm?: string | null
          team_id: number
          updated_at?: string | null
        }
        Update: {
          approved_player_id?: number | null
          auth_user_id?: string | null
          character_id?: number | null
          class_spec_id?: number | null
          id?: number
          is_backup_healer?: boolean
          is_backup_tank?: boolean
          is_trial?: boolean | null
          main_swap?: boolean
          off_specs?: string | null
          officer_notice_pending?: boolean
          person_id?: number | null
          player_note?: string | null
          reviewed_at?: string | null
          reviewed_by?: number | null
          season?: string | null
          signup_name_realm?: string
          signup_officer_note?: string | null
          status?: string
          submitted_at?: string
          swap_class_spec_id?: number | null
          swap_from_name_realm?: string | null
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "season_signups_approved_player_id_fkey"
            columns: ["approved_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_signups_approved_player_id_fkey"
            columns: ["approved_player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "season_signups_approved_player_id_fkey"
            columns: ["approved_player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "season_signups_character_id_fkey"
            columns: ["character_id"]
            isOneToOne: false
            referencedRelation: "characters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_signups_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_signups_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_signups_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "season_signups_swap_class_spec_id_fkey"
            columns: ["swap_class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      season_track_floors: {
        Row: {
          created_at: string
          item_level: number
          season: string
          track: string
        }
        Insert: {
          created_at?: string
          item_level: number
          season: string
          track: string
        }
        Update: {
          created_at?: string
          item_level?: number
          season?: string
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_track_floors_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_track_steps: {
        Row: {
          item_level: number
          rank: number
          season: string
          track: string
        }
        Insert: {
          item_level: number
          rank: number
          season: string
          track: string
        }
        Update: {
          item_level?: number
          rank?: number
          season?: string
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_track_steps_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_vault_raids: {
        Row: {
          instance_id: number
          name: string
          season: string
        }
        Insert: {
          instance_id: number
          name: string
          season: string
        }
        Update: {
          instance_id?: number
          name?: string
          season?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_vault_raids_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      season_vault_rewards: {
        Row: {
          difficulty: string | null
          encounter_id: number | null
          from_level: number | null
          rank: number
          season: string
          track: string
          vault_row: string
        }
        Insert: {
          difficulty?: string | null
          encounter_id?: number | null
          from_level?: number | null
          rank: number
          season: string
          track: string
          vault_row: string
        }
        Update: {
          difficulty?: string | null
          encounter_id?: number | null
          from_level?: number | null
          rank?: number
          season?: string
          track?: string
          vault_row?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_vault_rewards_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "season_vault_rewards_season_track_rank_fkey"
            columns: ["season", "track", "rank"]
            isOneToOne: false
            referencedRelation: "season_track_steps"
            referencedColumns: ["season", "track", "rank"]
          },
        ]
      }
      season_vault_slots: {
        Row: {
          needs: number
          season: string
          slot: number
          vault_row: string
        }
        Insert: {
          needs: number
          season: string
          slot: number
          vault_row: string
        }
        Update: {
          needs?: number
          season?: string
          slot?: number
          vault_row?: string
        }
        Relationships: [
          {
            foreignKeyName: "season_vault_slots_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      seasons: {
        Row: {
          code: string
          created_at: string
          display_name: string
          ends_at: string | null
          expansion: string | null
          position: number
          starts_at: string | null
        }
        Insert: {
          code: string
          created_at?: string
          display_name: string
          ends_at?: string | null
          expansion?: string | null
          position?: number
          starts_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          display_name?: string
          ends_at?: string | null
          expansion?: string | null
          position?: number
          starts_at?: string | null
        }
        Relationships: []
      }
      self_received_requests: {
        Row: {
          id: number
          myth_top: boolean
          note: string | null
          officer_notes: string | null
          player_id: number | null
          self_item_id: number
          slot: string | null
          source: string | null
          status: string
          submitted_at: string
          team_id: number
          track: string | null
          updated_at: string | null
        }
        Insert: {
          id?: number
          myth_top?: boolean
          note?: string | null
          officer_notes?: string | null
          player_id?: number | null
          self_item_id: number
          slot?: string | null
          source?: string | null
          status?: string
          submitted_at?: string
          team_id: number
          track?: string | null
          updated_at?: string | null
        }
        Update: {
          id?: number
          myth_top?: boolean
          note?: string | null
          officer_notes?: string | null
          player_id?: number | null
          self_item_id?: number
          slot?: string | null
          source?: string | null
          status?: string
          submitted_at?: string
          team_id?: number
          track?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "self_received_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "self_received_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "self_received_requests_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "self_received_requests_self_item_id_fkey"
            columns: ["self_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "self_received_requests_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_item_preferences: {
        Row: {
          created_at: string
          id: number
          item_id: number
          note: string | null
          signup_id: number
          slot: string | null
          status: string
          synced_bis: boolean
          updated_at: string | null
        }
        Insert: {
          created_at?: string
          id?: number
          item_id: number
          note?: string | null
          signup_id: number
          slot?: string | null
          status: string
          synced_bis?: boolean
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          id?: number
          item_id?: number
          note?: string | null
          signup_id?: number
          slot?: string | null
          status?: string
          synced_bis?: boolean
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signup_item_preferences_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signup_item_preferences_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "incoming_roster"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "signup_item_preferences_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "pending_roster"
            referencedColumns: ["signup_id"]
          },
          {
            foreignKeyName: "signup_item_preferences_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: false
            referencedRelation: "season_signups"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          gear_sync_last_cron_run: Json | null
          gear_sync_last_officer_run: Json | null
          guild_creation_open: boolean
          id: number
          maintenance_message: string | null
          maintenance_mode: boolean
          updated_at: string
        }
        Insert: {
          gear_sync_last_cron_run?: Json | null
          gear_sync_last_officer_run?: Json | null
          guild_creation_open?: boolean
          id?: number
          maintenance_message?: string | null
          maintenance_mode?: boolean
          updated_at?: string
        }
        Update: {
          gear_sync_last_cron_run?: Json | null
          gear_sync_last_officer_run?: Json | null
          guild_creation_open?: boolean
          id?: number
          maintenance_message?: string | null
          maintenance_mode?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      staff_invites: {
        Row: {
          accepted_at: string | null
          accepted_by: number | null
          code_hash: string
          created_at: string
          decided_at: string | null
          decided_by: number | null
          expires_at: string
          id: number
          made_by: number | null
          rank: string
          status: string
        }
        Insert: {
          accepted_at?: string | null
          accepted_by?: number | null
          code_hash: string
          created_at?: string
          decided_at?: string | null
          decided_by?: number | null
          expires_at: string
          id?: number
          made_by?: number | null
          rank: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          accepted_by?: number | null
          code_hash?: string
          created_at?: string
          decided_at?: string | null
          decided_by?: number | null
          expires_at?: string
          id?: number
          made_by?: number | null
          rank?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_invites_accepted_by_fkey"
            columns: ["accepted_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_invites_decided_by_fkey"
            columns: ["decided_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_invites_made_by_fkey"
            columns: ["made_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      streamers: {
        Row: {
          created_at: string
          guild_wide_opt_out: boolean
          id: number
          is_live: boolean
          last_checked_at: string | null
          player_id: number
          schedule_note: string | null
          team_id: number
          twitch_channel: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string
          guild_wide_opt_out?: boolean
          id?: number
          is_live?: boolean
          last_checked_at?: string | null
          player_id: number
          schedule_note?: string | null
          team_id: number
          twitch_channel: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string
          guild_wide_opt_out?: boolean
          id?: number
          is_live?: boolean
          last_checked_at?: string | null
          player_id?: number
          schedule_note?: string | null
          team_id?: number
          twitch_channel?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "streamers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "streamers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "streamers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: true
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "streamers_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_devices: {
        Row: {
          id: number
          key_hash: string
          last_used_at: string | null
          linked_at: string
          name: string
          person_id: number
          system: string
          unlinked_at: string | null
        }
        Insert: {
          id?: never
          key_hash: string
          last_used_at?: string | null
          linked_at?: string
          name: string
          person_id: number
          system: string
          unlinked_at?: string | null
        }
        Update: {
          id?: never
          key_hash?: string
          last_used_at?: string | null
          linked_at?: string
          name?: string
          person_id?: number
          system?: string
          unlinked_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sync_devices_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      sync_link_codes: {
        Row: {
          challenge: string
          code_hash: string
          created_at: string
          device_name: string
          device_system: string
          expires_at: string
          person_id: number
          used_at: string | null
        }
        Insert: {
          challenge: string
          code_hash: string
          created_at?: string
          device_name: string
          device_system: string
          expires_at: string
          person_id: number
          used_at?: string | null
        }
        Update: {
          challenge?: string
          code_hash?: string
          created_at?: string
          device_name?: string
          device_system?: string
          expires_at?: string
          person_id?: number
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sync_link_codes_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      team_application_questions: {
        Row: {
          answer_type: string
          choices: string[]
          id: number
          label: string
          max_length: number | null
          prompt: string
          required: boolean
          sort_order: number
          team_id: number
        }
        Insert: {
          answer_type: string
          choices?: string[]
          id?: never
          label: string
          max_length?: number | null
          prompt: string
          required?: boolean
          sort_order: number
          team_id: number
        }
        Update: {
          answer_type?: string
          choices?: string[]
          id?: never
          label?: string
          max_length?: number | null
          prompt?: string
          required?: boolean
          sort_order?: number
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_application_questions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_recruiting"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_application_starters: {
        Row: {
          is_on: boolean
          prompt: string | null
          required: boolean
          starter_key: string
          team_id: number
        }
        Insert: {
          is_on: boolean
          prompt?: string | null
          required: boolean
          starter_key: string
          team_id: number
        }
        Update: {
          is_on?: boolean
          prompt?: string | null
          required?: boolean
          starter_key?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_application_starters_starter_key_fkey"
            columns: ["starter_key"]
            isOneToOne: false
            referencedRelation: "application_starter_questions"
            referencedColumns: ["key"]
          },
          {
            foreignKeyName: "team_application_starters_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_recruiting"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_attendance_posts: {
        Row: {
          channel_id: string
          content_key: string
          message_id: string
          posted_at: string
          raid_date: string
          team_id: number
        }
        Insert: {
          channel_id: string
          content_key: string
          message_id: string
          posted_at?: string
          raid_date: string
          team_id: number
        }
        Update: {
          channel_id?: string
          content_key?: string
          message_id?: string
          posted_at?: string
          raid_date?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_attendance_posts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_attendance_shares: {
        Row: {
          effective_from: string
          share: number
          status: string
          team_id: number
        }
        Insert: {
          effective_from: string
          share: number
          status: string
          team_id: number
        }
        Update: {
          effective_from?: string
          share?: number
          status?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_attendance_shares_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_boss_order: {
        Row: {
          encounter_id: number
          position: number
          team_id: number
          updated_at: string
        }
        Insert: {
          encounter_id: number
          position: number
          team_id: number
          updated_at?: string
        }
        Update: {
          encounter_id?: number
          position?: number
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_boss_order_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_boss_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_boss_role_targets: {
        Row: {
          encounter_id: number
          healers: number | null
          melee: number | null
          ranged: number | null
          tanks: number | null
          team_id: number
          updated_at: string
        }
        Insert: {
          encounter_id: number
          healers?: number | null
          melee?: number | null
          ranged?: number | null
          tanks?: number | null
          team_id: number
          updated_at?: string
        }
        Update: {
          encounter_id?: number
          healers?: number | null
          melee?: number | null
          ranged?: number | null
          tanks?: number | null
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_boss_role_targets_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_boss_role_targets_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_discord_config: {
        Row: {
          after_raid: string
          apps_script_url: string | null
          attendance_channel_id: string | null
          created_at: string
          guild_id: string
          mplus_ping_role_id: string | null
          officer_channel_id: string | null
          old_bot: boolean
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          quiet_hours_timezone: string | null
          roster_ping_role_id: string | null
          roster_script_url: string | null
          rsvp_ping_role_id: string | null
          signup_channel_id: string | null
          team_id: number
          updated_at: string
        }
        Insert: {
          after_raid?: string
          apps_script_url?: string | null
          attendance_channel_id?: string | null
          created_at?: string
          guild_id: string
          mplus_ping_role_id?: string | null
          officer_channel_id?: string | null
          old_bot?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          quiet_hours_timezone?: string | null
          roster_ping_role_id?: string | null
          roster_script_url?: string | null
          rsvp_ping_role_id?: string | null
          signup_channel_id?: string | null
          team_id: number
          updated_at?: string
        }
        Update: {
          after_raid?: string
          apps_script_url?: string | null
          attendance_channel_id?: string | null
          created_at?: string
          guild_id?: string
          mplus_ping_role_id?: string | null
          officer_channel_id?: string | null
          old_bot?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          quiet_hours_timezone?: string | null
          roster_ping_role_id?: string | null
          roster_script_url?: string | null
          rsvp_ping_role_id?: string | null
          signup_channel_id?: string | null
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_discord_config_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_discord_posts: {
        Row: {
          channel_id: string | null
          kind: string
          last_posted_at: string | null
          ping_role_id: string | null
          post_done_on: string | null
          post_time: string | null
          post_timezone: string | null
          post_weekday: number | null
          post_weekdays: number[] | null
          rsvp_hours: number | null
          rsvp_time: string | null
          rsvp_timezone: string | null
          rsvp_when: string | null
          team_id: number
          updated_at: string
        }
        Insert: {
          channel_id?: string | null
          kind: string
          last_posted_at?: string | null
          ping_role_id?: string | null
          post_done_on?: string | null
          post_time?: string | null
          post_timezone?: string | null
          post_weekday?: number | null
          post_weekdays?: number[] | null
          rsvp_hours?: number | null
          rsvp_time?: string | null
          rsvp_timezone?: string | null
          rsvp_when?: string | null
          team_id: number
          updated_at?: string
        }
        Update: {
          channel_id?: string | null
          kind?: string
          last_posted_at?: string | null
          ping_role_id?: string | null
          post_done_on?: string | null
          post_time?: string | null
          post_timezone?: string | null
          post_weekday?: number | null
          post_weekdays?: number[] | null
          rsvp_hours?: number | null
          rsvp_time?: string | null
          rsvp_timezone?: string | null
          rsvp_when?: string | null
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_discord_posts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_discord_config"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_discord_signup_sheets: {
        Row: {
          channel_id: string
          created_at: string
          hours_before: number | null
          id: number
          keep_raids_posted: number | null
          last_posted_at: string | null
          ping_role_id: string | null
          raid_days: number[]
          team_id: number
          updated_at: string
        }
        Insert: {
          channel_id: string
          created_at?: string
          hours_before?: number | null
          id?: never
          keep_raids_posted?: number | null
          last_posted_at?: string | null
          ping_role_id?: string | null
          raid_days: number[]
          team_id: number
          updated_at?: string
        }
        Update: {
          channel_id?: string
          created_at?: string
          hours_before?: number | null
          id?: never
          keep_raids_posted?: number | null
          last_posted_at?: string | null
          ping_role_id?: string | null
          raid_days?: number[]
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_discord_signup_sheets_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_discord_config"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_invite_links: {
        Row: {
          code: string
          created_at: string
          expires_at: string | null
          team_id: number
          updated_at: string | null
        }
        Insert: {
          code: string
          created_at?: string
          expires_at?: string | null
          team_id: number
          updated_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string | null
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_invite_links_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_leave: {
        Row: {
          ends_on: string | null
          id: number
          reason: string
          set_by: number | null
          starts_on: string
          team_id: number
          team_member_id: number
          updated_at: string
        }
        Insert: {
          ends_on?: string | null
          id?: never
          reason: string
          set_by?: number | null
          starts_on: string
          team_id: number
          team_member_id: number
          updated_at?: string
        }
        Update: {
          ends_on?: string | null
          id?: never
          reason?: string
          set_by?: number | null
          starts_on?: string
          team_id?: number
          team_member_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_leave_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_leave_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_leave_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: true
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      team_lineup_posts: {
        Row: {
          channel_id: string | null
          content_key: string
          covers_until: string | null
          finished_at: string | null
          message_id: string | null
          posted_at: string
          team_id: number
          week_of: string
        }
        Insert: {
          channel_id?: string | null
          content_key: string
          covers_until?: string | null
          finished_at?: string | null
          message_id?: string | null
          posted_at?: string
          team_id: number
          week_of: string
        }
        Update: {
          channel_id?: string | null
          content_key?: string
          covers_until?: string | null
          finished_at?: string | null
          message_id?: string | null
          posted_at?: string
          team_id?: number
          week_of?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_lineup_posts_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_lineup_settings: {
        Row: {
          healers_wanted: number
          tanks_wanted: number
          team_id: number
          updated_at: string
        }
        Insert: {
          healers_wanted?: number
          tanks_wanted?: number
          team_id: number
          updated_at?: string
        }
        Update: {
          healers_wanted?: number
          tanks_wanted?: number
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_lineup_settings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_members: {
        Row: {
          archived_at: string | null
          auth_user_id: string | null
          discord_id: string
          id: number
          name_realm: string | null
          person_id: number
          rank: string
          role: string
          team_id: number
          updated_at: string | null
        }
        Insert: {
          archived_at?: string | null
          auth_user_id?: string | null
          discord_id: string
          id?: number
          name_realm?: string | null
          person_id: number
          rank: string
          role: string
          team_id: number
          updated_at?: string | null
        }
        Update: {
          archived_at?: string | null
          auth_user_id?: string | null
          discord_id?: string
          id?: number
          name_realm?: string | null
          person_id?: number
          rank?: string
          role?: string
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_members_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_members_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_raid_fights: {
        Row: {
          boss_percentage: number | null
          created_at: string
          difficulty: string
          encounter_id: number
          ended_at: string
          fight_id: number
          fight_percentage: number | null
          kill: boolean
          last_phase: number | null
          last_phase_is_intermission: boolean | null
          report_code: string
          started_at: string
          team_id: number
          updated_at: string
        }
        Insert: {
          boss_percentage?: number | null
          created_at?: string
          difficulty: string
          encounter_id: number
          ended_at: string
          fight_id: number
          fight_percentage?: number | null
          kill: boolean
          last_phase?: number | null
          last_phase_is_intermission?: boolean | null
          report_code: string
          started_at: string
          team_id: number
          updated_at?: string
        }
        Update: {
          boss_percentage?: number | null
          created_at?: string
          difficulty?: string
          encounter_id?: number
          ended_at?: string
          fight_id?: number
          fight_percentage?: number | null
          kill?: boolean
          last_phase?: number | null
          last_phase_is_intermission?: boolean | null
          report_code?: string
          started_at?: string
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_raid_fights_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_raid_fights_team_id_report_code_fkey"
            columns: ["team_id", "report_code"]
            isOneToOne: false
            referencedRelation: "team_raid_reports"
            referencedColumns: ["team_id", "report_code"]
          },
        ]
      }
      team_raid_kills: {
        Row: {
          created_at: string
          difficulty: string
          encounter_id: number
          fight_id: number
          id: number
          raid_date: string
          report_code: string
          report_started_at: string
          team_id: number
        }
        Insert: {
          created_at?: string
          difficulty: string
          encounter_id: number
          fight_id: number
          id?: never
          raid_date: string
          report_code: string
          report_started_at: string
          team_id: number
        }
        Update: {
          created_at?: string
          difficulty?: string
          encounter_id?: number
          fight_id?: number
          id?: never
          raid_date?: string
          report_code?: string
          report_started_at?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_raid_kills_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_raid_kills_report_fkey"
            columns: ["team_id", "report_code"]
            isOneToOne: false
            referencedRelation: "team_raid_reports"
            referencedColumns: ["team_id", "report_code"]
          },
          {
            foreignKeyName: "team_raid_kills_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_raid_progress: {
        Row: {
          encounter_id: number
          heroic_best_pct: number | null
          heroic_date: string | null
          heroic_fight_id: number | null
          heroic_pulls: number | null
          heroic_report_code: string | null
          id: number
          mythic_best_pct: number | null
          mythic_date: string | null
          mythic_fight_id: number | null
          mythic_pulls: number | null
          mythic_report_code: string | null
          team_id: number
          updated_at: string | null
        }
        Insert: {
          encounter_id: number
          heroic_best_pct?: number | null
          heroic_date?: string | null
          heroic_fight_id?: number | null
          heroic_pulls?: number | null
          heroic_report_code?: string | null
          id?: number
          mythic_best_pct?: number | null
          mythic_date?: string | null
          mythic_fight_id?: number | null
          mythic_pulls?: number | null
          mythic_report_code?: string | null
          team_id: number
          updated_at?: string | null
        }
        Update: {
          encounter_id?: number
          heroic_best_pct?: number | null
          heroic_date?: string | null
          heroic_fight_id?: number | null
          heroic_pulls?: number | null
          heroic_report_code?: string | null
          id?: number
          mythic_best_pct?: number | null
          mythic_date?: string | null
          mythic_fight_id?: number | null
          mythic_pulls?: number | null
          mythic_report_code?: string | null
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "team_raid_progress_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_raid_progress_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_raid_reports: {
        Row: {
          boss_kills: number
          boss_pulls: number
          created_at: string
          effective_kind: string | null
          kind: string
          kind_override: string | null
          kind_override_at: string | null
          kind_override_by: number | null
          missing_since: string | null
          raid_date: string
          report_code: string
          started_at: string
          team_id: number
          title: string | null
          updated_at: string
          wcl_zone_id: number | null
        }
        Insert: {
          boss_kills?: number
          boss_pulls?: number
          created_at?: string
          effective_kind?: string | null
          kind: string
          kind_override?: string | null
          kind_override_at?: string | null
          kind_override_by?: number | null
          missing_since?: string | null
          raid_date: string
          report_code: string
          started_at: string
          team_id: number
          title?: string | null
          updated_at?: string
          wcl_zone_id?: number | null
        }
        Update: {
          boss_kills?: number
          boss_pulls?: number
          created_at?: string
          effective_kind?: string | null
          kind?: string
          kind_override?: string | null
          kind_override_at?: string | null
          kind_override_by?: number | null
          missing_since?: string | null
          raid_date?: string
          report_code?: string
          started_at?: string
          team_id?: number
          title?: string | null
          updated_at?: string
          wcl_zone_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "team_raid_reports_kind_override_by_fkey"
            columns: ["kind_override_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_raid_reports_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_raider_order: {
        Row: {
          player_id: number
          position: number
          role: string
          team_id: number
          updated_at: string
        }
        Insert: {
          player_id: number
          position: number
          role: string
          team_id: number
          updated_at?: string
        }
        Update: {
          player_id?: number
          position?: number
          role?: string
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_raider_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_raider_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "team_raider_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "team_raider_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_rank_permissions: {
        Row: {
          permission: string
          rank: string
          scope: string
          team_id: number
        }
        Insert: {
          permission: string
          rank: string
          scope?: string
          team_id: number
        }
        Update: {
          permission?: string
          rank?: string
          scope?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_rank_permissions_permission_scope_fkey"
            columns: ["permission", "scope"]
            isOneToOne: false
            referencedRelation: "rank_permissions"
            referencedColumns: ["permission", "scope"]
          },
          {
            foreignKeyName: "team_rank_permissions_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_rare_items: {
        Row: {
          item_id: number
          rare: boolean
          season: string
          set_at: string
          set_by: number | null
          team_id: number
        }
        Insert: {
          item_id: number
          rare: boolean
          season: string
          set_at?: string
          set_by?: number | null
          team_id: number
        }
        Update: {
          item_id?: number
          rare?: boolean
          season?: string
          set_at?: string
          set_by?: number | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_rare_items_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_rare_items_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "team_rare_items_set_by_fkey"
            columns: ["set_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_rare_items_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_recruiting: {
        Row: {
          about: string | null
          add_to_server: boolean
          alts_expected: number | null
          attendance_percent: number | null
          close_no_reply_after_hours: number | null
          delete_closed_after_hours: number | null
          discord_mode: string
          dm_reply_after_minutes: number | null
          exceptional_line: string
          exceptional_line_on: boolean
          extra_night: string
          join_method: string
          listed_on_guild_page: boolean
          logs_required: boolean
          min_item_level: number | null
          officer_thread_with_ticket: boolean
          other_requirements: string | null
          ping_officers_after_hours: number | null
          ping_owner_after_hours: number | null
          ptr_testing: string
          raid_languages: string[]
          remind_after_hours: number | null
          schedule_note: string | null
          split_runs: string
          taking_applications: boolean
          team_id: number
          ticket_category_id: string | null
          ticket_link: string | null
          trial_days: number
          trial_end_notice_hours: number | null
          updated_at: string
          visible_to_guild_admins: boolean
          visible_to_role_ids: string[]
          visible_to_team_assistants: boolean
          visible_to_team_officers: boolean
        }
        Insert: {
          about?: string | null
          add_to_server?: boolean
          alts_expected?: number | null
          attendance_percent?: number | null
          close_no_reply_after_hours?: number | null
          delete_closed_after_hours?: number | null
          discord_mode?: string
          dm_reply_after_minutes?: number | null
          exceptional_line?: string
          exceptional_line_on?: boolean
          extra_night?: string
          join_method?: string
          listed_on_guild_page?: boolean
          logs_required?: boolean
          min_item_level?: number | null
          officer_thread_with_ticket?: boolean
          other_requirements?: string | null
          ping_officers_after_hours?: number | null
          ping_owner_after_hours?: number | null
          ptr_testing?: string
          raid_languages?: string[]
          remind_after_hours?: number | null
          schedule_note?: string | null
          split_runs?: string
          taking_applications?: boolean
          team_id: number
          ticket_category_id?: string | null
          ticket_link?: string | null
          trial_days?: number
          trial_end_notice_hours?: number | null
          updated_at?: string
          visible_to_guild_admins?: boolean
          visible_to_role_ids?: string[]
          visible_to_team_assistants?: boolean
          visible_to_team_officers?: boolean
        }
        Update: {
          about?: string | null
          add_to_server?: boolean
          alts_expected?: number | null
          attendance_percent?: number | null
          close_no_reply_after_hours?: number | null
          delete_closed_after_hours?: number | null
          discord_mode?: string
          dm_reply_after_minutes?: number | null
          exceptional_line?: string
          exceptional_line_on?: boolean
          extra_night?: string
          join_method?: string
          listed_on_guild_page?: boolean
          logs_required?: boolean
          min_item_level?: number | null
          officer_thread_with_ticket?: boolean
          other_requirements?: string | null
          ping_officers_after_hours?: number | null
          ping_owner_after_hours?: number | null
          ptr_testing?: string
          raid_languages?: string[]
          remind_after_hours?: number | null
          schedule_note?: string | null
          split_runs?: string
          taking_applications?: boolean
          team_id?: number
          ticket_category_id?: string | null
          ticket_link?: string | null
          trial_days?: number
          trial_end_notice_hours?: number | null
          updated_at?: string
          visible_to_guild_admins?: boolean
          visible_to_role_ids?: string[]
          visible_to_team_assistants?: boolean
          visible_to_team_officers?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "team_recruiting_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_recruiting_spots: {
        Row: {
          class_spec_id: number | null
          id: number
          priority: string
          role: string
          sort_order: number
          team_id: number
        }
        Insert: {
          class_spec_id?: number | null
          id?: never
          priority: string
          role: string
          sort_order: number
          team_id: number
        }
        Update: {
          class_spec_id?: number | null
          id?: never
          priority?: string
          role?: string
          sort_order?: number
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_recruiting_spots_class_spec_id_fkey"
            columns: ["class_spec_id"]
            isOneToOne: false
            referencedRelation: "classes_specs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_recruiting_spots_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_recruiting"
            referencedColumns: ["team_id"]
          },
        ]
      }
      team_schedule_settings: {
        Row: {
          default_difficulty: string | null
          team_id: number
          updated_at: string
        }
        Insert: {
          default_difficulty?: string | null
          team_id: number
          updated_at?: string
        }
        Update: {
          default_difficulty?: string | null
          team_id?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "team_schedule_settings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_seasons: {
        Row: {
          id: number
          season_code: string
          signups_open: boolean
          team_id: number
          updated_at: string
          wishlist_open: boolean
        }
        Insert: {
          id?: number
          season_code: string
          signups_open?: boolean
          team_id: number
          updated_at?: string
          wishlist_open?: boolean
        }
        Update: {
          id?: number
          season_code?: string
          signups_open?: boolean
          team_id?: number
          updated_at?: string
          wishlist_open?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "team_seasons_season_code_fkey"
            columns: ["season_code"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "team_seasons_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_settings: {
        Row: {
          attendance_sync_last_run: Json | null
          config: Json
          team_id: number
          updated_at: string | null
        }
        Insert: {
          attendance_sync_last_run?: Json | null
          config?: Json
          team_id: number
          updated_at?: string | null
        }
        Update: {
          attendance_sync_last_run?: Json | null
          config?: Json
          team_id?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "settings_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      team_viserio_keys: {
        Row: {
          added_at: string
          added_by: number | null
          blocked_until: string | null
          group_id: string
          group_name: string
          key_hint: string
          key_secret_id: string
          last_error: string | null
          last_error_at: string | null
          last_sent_at: string | null
          lineup_setups: string
          send_claim: string | null
          sending_until: string | null
          team_id: number
        }
        Insert: {
          added_at?: string
          added_by?: number | null
          blocked_until?: string | null
          group_id: string
          group_name: string
          key_hint: string
          key_secret_id: string
          last_error?: string | null
          last_error_at?: string | null
          last_sent_at?: string | null
          lineup_setups?: string
          send_claim?: string | null
          sending_until?: string | null
          team_id: number
        }
        Update: {
          added_at?: string
          added_by?: number | null
          blocked_until?: string | null
          group_id?: string
          group_name?: string
          key_hint?: string
          key_secret_id?: string
          last_error?: string | null
          last_error_at?: string | null
          last_sent_at?: string | null
          lineup_setups?: string
          send_claim?: string | null
          sending_until?: string | null
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "team_viserio_keys_added_by_fkey"
            columns: ["added_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_viserio_keys_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: true
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      teams: {
        Row: {
          archived_at: string | null
          game: string
          guild_id: number
          id: number
          ingame_guild_name: string | null
          name: string
          open_roster: boolean
          ruleset: string | null
          slug: string
          sort_order: number | null
          team_plan: boolean
          unlisted: boolean
          wcl_guild_id: number | null
        }
        Insert: {
          archived_at?: string | null
          game?: string
          guild_id: number
          id?: number
          ingame_guild_name?: string | null
          name: string
          open_roster?: boolean
          ruleset?: string | null
          slug?: string
          sort_order?: number | null
          team_plan?: boolean
          unlisted?: boolean
          wcl_guild_id?: number | null
        }
        Update: {
          archived_at?: string | null
          game?: string
          guild_id?: number
          id?: number
          ingame_guild_name?: string | null
          name?: string
          open_roster?: boolean
          ruleset?: string | null
          slug?: string
          sort_order?: number | null
          team_plan?: boolean
          unlisted?: boolean
          wcl_guild_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "teams_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
        ]
      }
      tier_token_map: {
        Row: {
          class: string
          created_at: string
          id: number
          resolved_item_id: number
          season: string
          token_item_id: number
        }
        Insert: {
          class: string
          created_at?: string
          id?: number
          resolved_item_id: number
          season: string
          token_item_id: number
        }
        Update: {
          class?: string
          created_at?: string
          id?: number
          resolved_item_id?: number
          season?: string
          token_item_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "tier_token_map_resolved_item_id_fkey"
            columns: ["resolved_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "tier_token_map_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "tier_token_map_token_item_id_fkey"
            columns: ["token_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
        ]
      }
      track_bonus_ids: {
        Row: {
          bonus_id: number
          created_at: string
          rank: number
          season: string
          track: string
        }
        Insert: {
          bonus_id: number
          created_at?: string
          rank: number
          season: string
          track: string
        }
        Update: {
          bonus_id?: number
          created_at?: string
          rank?: number
          season?: string
          track?: string
        }
        Relationships: [
          {
            foreignKeyName: "track_bonus_ids_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      viserio_lineup_setups: {
        Row: {
          fetched_at: string
          setup_id: string
          team_id: number
        }
        Insert: {
          fetched_at?: string
          setup_id: string
          team_id: number
        }
        Update: {
          fetched_at?: string
          setup_id?: string
          team_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "viserio_lineup_setups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_viserio_keys"
            referencedColumns: ["team_id"]
          },
        ]
      }
      viserio_member_links: {
        Row: {
          fetched_at: string
          matched_by: string
          team_id: number
          team_member_id: number
          viserio_member_id: string
          viserio_name: string
        }
        Insert: {
          fetched_at?: string
          matched_by: string
          team_id: number
          team_member_id: number
          viserio_member_id: string
          viserio_name: string
        }
        Update: {
          fetched_at?: string
          matched_by?: string
          team_id?: number
          team_member_id?: number
          viserio_member_id?: string
          viserio_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "viserio_member_links_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_viserio_keys"
            referencedColumns: ["team_id"]
          },
          {
            foreignKeyName: "viserio_member_links_team_member_id_fkey"
            columns: ["team_member_id"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
        ]
      }
      viserio_roster_queue: {
        Row: {
          fetched_at: string | null
          queued_at: string
          removed_characters: string[] | null
          team_id: number
          team_member_id: number
          viserio_member_id: string | null
        }
        Insert: {
          fetched_at?: string | null
          queued_at?: string
          removed_characters?: string[] | null
          team_id: number
          team_member_id: number
          viserio_member_id?: string | null
        }
        Update: {
          fetched_at?: string | null
          queued_at?: string
          removed_characters?: string[] | null
          team_id?: number
          team_member_id?: number
          viserio_member_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "viserio_roster_queue_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "team_viserio_keys"
            referencedColumns: ["team_id"]
          },
        ]
      }
      welcome_back: {
        Row: {
          guild_id: number
          marked_at: string
          marked_by: number | null
          officer_record: boolean
          person_id: number
          watch_note: string | null
          welcome_back: boolean
          welcomed_at: string | null
          welcomed_by: number | null
          why_not: string
        }
        Insert: {
          guild_id: number
          marked_at?: string
          marked_by?: number | null
          officer_record?: boolean
          person_id: number
          watch_note?: string | null
          welcome_back: boolean
          welcomed_at?: string | null
          welcomed_by?: number | null
          why_not: string
        }
        Update: {
          guild_id?: number
          marked_at?: string
          marked_by?: number | null
          officer_record?: boolean
          person_id?: number
          watch_note?: string | null
          welcome_back?: boolean
          welcomed_at?: string | null
          welcomed_by?: number | null
          why_not?: string
        }
        Relationships: [
          {
            foreignKeyName: "welcome_back_guild_id_fkey"
            columns: ["guild_id"]
            isOneToOne: false
            referencedRelation: "guilds"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welcome_back_marked_by_fkey"
            columns: ["marked_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welcome_back_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "welcome_back_welcomed_by_fkey"
            columns: ["welcomed_by"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      bis_demand_vs_awards: {
        Row: {
          awarded_count: number | null
          demand_count: number | null
          item_id: number | null
          item_name: string | null
          season: string | null
          slot: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "item_preferences_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "item_preferences_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      boe_managers: {
        Row: {
          auth_user_id: string | null
          created_at: string | null
          discord_id: string | null
          id: number | null
          person_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "guild_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      guild_officers: {
        Row: {
          auth_user_id: string | null
          created_at: string | null
          discord_id: string | null
          id: number | null
          person_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "guild_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      incoming_roster: {
        Row: {
          class: string | null
          role: string | null
          signup_id: number | null
          signup_name_realm: string | null
          spec: string | null
          status: string | null
          swap_from_name_realm: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "signups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      pending_roster: {
        Row: {
          class: string | null
          class_spec_id: number | null
          main_swap: boolean | null
          off_specs: string | null
          player_note: string | null
          reviewed_at: string | null
          reviewed_by: number | null
          role: string | null
          season: string | null
          signup_id: number | null
          signup_name_realm: string | null
          signup_officer_note: string | null
          spec: string | null
          swap_from_name_realm: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "season_signups_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "team_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "season_signups_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "signups_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_first_prio_counts: {
        Row: {
          first_prio_count: number | null
          name_realm: string | null
          player_id: number | null
          season: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_gaps: {
        Row: {
          name_realm: string | null
          player_id: number | null
          season: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_live_first_prios: {
        Row: {
          boss: string | null
          item_id: number | null
          item_name: string | null
          name_realm: string | null
          player_id: number | null
          priority_order_id: number | null
          season: string | null
          team_id: number | null
          track: string | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_same_boss_conflicts: {
        Row: {
          boss: string | null
          item_id: number | null
          item_name: string | null
          name_realm: string | null
          other_item_id: number | null
          other_item_name: string | null
          player_id: number | null
          season: string | null
          team_id: number | null
          track: string | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_item_id_fkey"
            columns: ["other_item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_stale_after_heroic: {
        Row: {
          item_id: number | null
          item_name: string | null
          name_realm: string | null
          player_id: number | null
          priority_order_id: number | null
          season: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      priority_order_stale_entries: {
        Row: {
          archived_at: string | null
          item_id: number | null
          item_name: string | null
          name_realm: string | null
          player_id: number | null
          priority_order_id: number | null
          rank: number | null
          season: string | null
          team_id: number | null
          track: string | null
        }
        Relationships: [
          {
            foreignKeyName: "priority_order_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "priority_order_gaps"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "rnlsi"
            referencedColumns: ["player_id"]
          },
          {
            foreignKeyName: "priority_order_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "priority_order_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      rnlsi: {
        Row: {
          last_award_at: string | null
          name_realm: string | null
          player_id: number | null
          raid_nights_since_last_item: number | null
          role: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "players_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      season_loot_pace: {
        Row: {
          items_awarded: number | null
          season: string | null
          season_week: number | null
          slot: string | null
          team_id: number | null
          track: string | null
        }
        Relationships: [
          {
            foreignKeyName: "loot_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rclc_loot_season_fkey"
            columns: ["season"]
            isOneToOne: false
            referencedRelation: "seasons"
            referencedColumns: ["code"]
          },
        ]
      }
      site_admins: {
        Row: {
          auth_user_id: string | null
          created_at: string | null
          discord_id: string | null
          id: number | null
          person_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "guild_grants_person_id_fkey"
            columns: ["person_id"]
            isOneToOne: false
            referencedRelation: "people"
            referencedColumns: ["id"]
          },
        ]
      }
      team_raid_kills_this_week: {
        Row: {
          difficulty: string | null
          encounter_id: number | null
          encounter_name: string | null
          fight_id: number | null
          raid_date: string | null
          report_code: string | null
          team_id: number | null
        }
        Relationships: [
          {
            foreignKeyName: "team_raid_kills_encounter_id_fkey"
            columns: ["encounter_id"]
            isOneToOne: false
            referencedRelation: "raid_encounters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "team_raid_kills_report_fkey"
            columns: ["team_id", "report_code"]
            isOneToOne: false
            referencedRelation: "team_raid_reports"
            referencedColumns: ["team_id", "report_code"]
          },
          {
            foreignKeyName: "team_raid_kills_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      add_mplus_member: {
        Args: { p_group_id: number; p_player_id: number; p_role: string }
        Returns: undefined
      }
      add_own_character: {
        Args: {
          p_character_id: number
          p_class_spec_id: number
          p_team_id: number
        }
        Returns: number
      }
      add_recruit: {
        Args: { p_discord_id: string; p_name_realm: string; p_team_id: number }
        Returns: number
      }
      add_recruit_note: {
        Args: { p_application_id: number; p_body: string }
        Returns: number
      }
      add_signup_to_roster: {
        Args: {
          p_archive_player_id?: number
          p_is_backup_healer?: boolean
          p_is_backup_tank?: boolean
          p_is_trial?: boolean
          p_signup_id: number
        }
        Returns: number
      }
      admin_create_team: {
        Args: { p_guild_id?: number; p_name: string; p_slug: string }
        Returns: number
      }
      admin_grant: {
        Args: {
          p_discord_id: string
          p_grant_type: string
          p_guild_id: number
          p_label: string
        }
        Returns: number
      }
      admin_grant_boe_manager: {
        Args: { p_discord_id: string; p_guild_id?: number }
        Returns: number
      }
      admin_grant_guild_officer: {
        Args: { p_discord_id: string; p_guild_id?: number }
        Returns: number
      }
      admin_grant_site_admin: {
        Args: { p_discord_id: string }
        Returns: number
      }
      admin_grant_team_role: {
        Args: { p_discord_id: string; p_role: string; p_team_id: number }
        Returns: string
      }
      admin_list_boe_managers: {
        Args: never
        Returns: {
          auth_user_id: string
          discord_id: string
          display_name: string
          guild_id: number
          id: number
        }[]
      }
      admin_list_grants: {
        Args: { p_grant_type: string }
        Returns: {
          auth_user_id: string
          discord_id: string
          display_name: string
          guild_id: number
          id: number
        }[]
      }
      admin_list_guild_officers: {
        Args: never
        Returns: {
          auth_user_id: string
          discord_id: string
          display_name: string
          guild_id: number
          id: number
        }[]
      }
      admin_list_site_admins: {
        Args: never
        Returns: {
          auth_user_id: string
          discord_id: string
          display_name: string
          guild_id: number
          id: number
        }[]
      }
      admin_revoke: {
        Args: {
          p_discord_id: string
          p_grant_type: string
          p_guild_id: number
          p_label: string
        }
        Returns: undefined
      }
      admin_revoke_boe_manager: {
        Args: { p_discord_id: string; p_guild_id?: number }
        Returns: undefined
      }
      admin_revoke_guild_officer: {
        Args: { p_discord_id: string; p_guild_id?: number }
        Returns: undefined
      }
      admin_revoke_site_admin: {
        Args: { p_discord_id: string }
        Returns: undefined
      }
      admin_revoke_team_role: {
        Args: { p_discord_id: string; p_team_id: number }
        Returns: undefined
      }
      admin_set_guild_creation_open: {
        Args: { p_open: boolean }
        Returns: undefined
      }
      admin_set_maintenance_mode: {
        Args: { p_enabled: boolean; p_message?: string }
        Returns: undefined
      }
      admin_set_team_archived: {
        Args: { p_archived: boolean; p_team_id: number }
        Returns: undefined
      }
      admin_set_team_plan: {
        Args: { p_on: boolean; p_team_id: number }
        Returns: undefined
      }
      admin_update_team: {
        Args: { p_name: string; p_slug: string; p_team_id: number }
        Returns: undefined
      }
      also_on_teams: {
        Args: { p_team_id: number }
        Returns: {
          player_id: number
          team_name: string
        }[]
      }
      answer_mplus_request: {
        Args: { p_accept: boolean; p_group_id: number; p_player_id: number }
        Returns: undefined
      }
      app_version: { Args: never; Returns: Json }
      application_picture_team: { Args: { p_name: string }; Returns: number }
      archive_player: {
        Args: { p_detail: string; p_player_id: number; p_reason: string }
        Returns: string
      }
      archive_team_member: {
        Args: {
          p_detail: string
          p_reason: string
          p_team_id: number
          p_team_member_id: number
          p_welcome_back?: boolean
          p_why_not?: string
        }
        Returns: undefined
      }
      ask_mplus_join: {
        Args: {
          p_group_id: number
          p_person_id: number
          p_player_id: number
          p_remind_minutes: number
          p_role: string
        }
        Returns: undefined
      }
      attendance_items_waiting: { Args: { p_team_id: number }; Returns: number }
      attendance_rsvps_before_start: {
        Args: { p_dates: string[]; p_team_id: number }
        Returns: {
          player_id: number
          raid_date: string
          status: string
        }[]
      }
      attendance_share: {
        Args: { p_raid_date: string; p_status: string; p_team_id: number }
        Returns: number
      }
      auth_user_for_discord_id: {
        Args: { p_discord_id: string }
        Returns: string
      }
      battlenet_account_id: {
        Args: { p_auth_user_id: string }
        Returns: string
      }
      boe_edit_item: {
        Args: {
          p_id: number
          p_item_id: number
          p_item_name: string
          p_note: string
          p_track: string
          p_upgrade_rank: string
        }
        Returns: undefined
      }
      boe_mark_paid: {
        Args: { p_donated?: boolean; p_id: number; p_paid_at?: string }
        Returns: undefined
      }
      boe_record_listing: {
        Args: {
          p_id: number
          p_listed_at?: string
          p_note?: string
          p_price: number
        }
        Returns: undefined
      }
      boe_record_sale: {
        Args: {
          p_buyer_name?: string
          p_from_id?: number
          p_id: number
          p_sale_price: number
          p_sold_at?: string
        }
        Returns: {
          ah_fee: number
          ah_price: number
          buyer_name: string
          finder_payout: number
          guild_cut: number
          member_rate_pct: number
          sale_channel: string
          sale_price: number
        }[]
      }
      boe_retire: {
        Args: { p_id: number; p_note?: string }
        Returns: undefined
      }
      boe_revert: { Args: { p_id: number }; Returns: string }
      boe_season_items: {
        Args: never
        Returns: {
          item_name: string
        }[]
      }
      bot_actor: { Args: { p_discord_id: string }; Returns: number }
      bot_add_recruit_note: {
        Args: {
          p_actor_discord_id: string
          p_application_id: number
          p_body: string
        }
        Returns: number
      }
      bot_check: {
        Args: { p_actor: number; p_application_id: number; p_note: boolean }
        Returns: undefined
      }
      bot_close_no_reply: {
        Args: { p_application_id: number }
        Returns: boolean
      }
      bot_close_recruit: {
        Args: {
          p_actor_discord_id: string
          p_application_id: number
          p_reason: string
          p_status: string
        }
        Returns: undefined
      }
      bot_extend_recruit_trial: {
        Args: {
          p_actor_discord_id: string
          p_application_id: number
          p_reason: string
        }
        Returns: string
      }
      bot_mark_recruit_joined: {
        Args: { p_actor_discord_id: string; p_application_id: number }
        Returns: undefined
      }
      bot_mark_recruit_not_joining: {
        Args: {
          p_actor_discord_id: string
          p_application_id: number
          p_detail: string
          p_reason: string
        }
        Returns: undefined
      }
      bot_reopen_recruit: {
        Args: { p_actor_discord_id: string; p_application_id: number }
        Returns: undefined
      }
      bot_start_recruit_trial: {
        Args: { p_actor_discord_id: string; p_application_id: number }
        Returns: number
      }
      build_rclc_export: {
        Args: { p_season: string; p_team_id: number; p_track: string }
        Returns: Json
      }
      build_rclc_sim_gains: {
        Args: { p_season: string; p_team_id: number; p_track: string }
        Returns: Json
      }
      build_rclc_sync_export: {
        Args: { p_season: string; p_team_id: number }
        Returns: Json
      }
      can_settle_boe: { Args: { p_team_id: number }; Returns: boolean }
      cancel_main_swap_request: {
        Args: { p_request_id: number }
        Returns: undefined
      }
      change_team_owner: {
        Args: { p_team_id: number; p_team_member_id: number }
        Returns: undefined
      }
      check_lineup_picks: {
        Args: { p_picks: Json; p_player_ids: number[]; p_team_id: number }
        Returns: undefined
      }
      check_lineup_players: {
        Args: { p_player_ids: number[]; p_team_id: number }
        Returns: undefined
      }
      check_priority_order_drift: {
        Args: { p_season: string; p_team_id: number }
        Returns: {
          current_top3: string[]
          item_id: number
          item_name: string
          saved_top3: string[]
          track: string
        }[]
      }
      claim_character: {
        Args: { p_name_realm: string; p_team_id: number }
        Returns: {
          name_realm: string
          role: string
        }[]
      }
      claim_discord_posts: {
        Args: { p_limit?: number }
        Returns: {
          action: string
          attempts: number
          created_at: string
          id: number
          kind: string
          payload: Json
          team_id: number
        }[]
      }
      claim_mplus_reminders: {
        Args: { p_limit?: number }
        Returns: {
          claimed_at: string
          discord_id: string
          dungeon: string
          group_id: number
          key_max: number
          key_min: number
          members: string[]
          path: string
          player_id: number
          starts_at: string
        }[]
      }
      claim_name: {
        Args: { p_name_id: number; p_team_id: number }
        Returns: undefined
      }
      claim_raid_signup_sheet: {
        Args: { p_channel_id: string; p_raid_date: string; p_team_id: number }
        Returns: {
          message_id: string
        }[]
      }
      clear_officer_record: {
        Args: { p_team_id: number; p_team_member_id: number }
        Returns: undefined
      }
      close_recruit: {
        Args: { p_application_id: number; p_reason: string; p_status: string }
        Returns: undefined
      }
      close_season: {
        Args: { p_roster_snapshot: Json; p_season: string; p_team_id: number }
        Returns: Json
      }
      close_started_season_signups: { Args: never; Returns: number }
      commit_attendance_scores: { Args: { p_team_id: number }; Returns: Json }
      create_guild: {
        Args: {
          p_name: string
          p_realm: string
          p_region: string
          p_team_name?: string
        }
        Returns: {
          guild_key: string
          team_key: string
        }[]
      }
      create_mplus_group: {
        Args: {
          p_armor_type: string
          p_dungeon_id: number
          p_key_max: number
          p_key_min: number
          p_need_dps: number
          p_need_healer: number
          p_need_tank: number
          p_note: string
          p_player_id: number
          p_remind_minutes?: number
          p_role: string
          p_starts_at: string
        }
        Returns: number
      }
      create_own_name: {
        Args: { p_label: string; p_team_id: number }
        Returns: number
      }
      create_sync_link_code: {
        Args: {
          p_challenge: string
          p_device_name: string
          p_device_system: string
        }
        Returns: string
      }
      create_team: {
        Args: { p_guild_id: number; p_name: string }
        Returns: {
          team_id: number
          team_key: string
        }[]
      }
      current_discord_id: { Args: never; Returns: string }
      current_season: { Args: { p_on?: string }; Returns: string }
      danger_clear_bis_requests: {
        Args: { p_team_id: number }
        Returns: number
      }
      danger_clear_mplus_exclusion_requests: {
        Args: { p_team_id: number }
        Returns: number
      }
      danger_clear_pending_roster: {
        Args: { p_team_id: number }
        Returns: number
      }
      danger_clear_season_signups: {
        Args: { p_team_id: number }
        Returns: number
      }
      danger_clear_self_received_requests: {
        Args: { p_team_id: number }
        Returns: number
      }
      declare_season_signup: {
        Args: {
          p_backup_healer?: boolean
          p_backup_tank?: boolean
          p_character_id: number
          p_class_spec_id: number
          p_note?: string
          p_off_specs?: string
          p_season: string
          p_team_id: number
        }
        Returns: number
      }
      delete_character_sim: { Args: { p_sim_id: number }; Returns: undefined }
      delete_mplus_group: { Args: { p_group_id: number }; Returns: undefined }
      delete_self_received_request: {
        Args: { p_id: number }
        Returns: undefined
      }
      direct_mark_received: {
        Args: {
          p_item_name: string
          p_name_realm: string
          p_note?: string
          p_slot?: string
          p_source?: string
          p_team_id: number
          p_track?: string
        }
        Returns: number
      }
      discord_boe_characters: {
        Args: { p_discord_id: string; p_team_id: number }
        Returns: {
          name_realm: string
          player_id: number
        }[]
      }
      discord_character: {
        Args: { p_discord_id: string; p_team_id: number }
        Returns: number
      }
      discord_end_leave: {
        Args: { p_discord_id: string; p_team_id: number }
        Returns: undefined
      }
      discord_received_items: {
        Args: { p_discord_id: string; p_search?: string; p_team_id: number }
        Returns: {
          is_placeholder: boolean
          item_name: string
          shown_name: string
          slot: string
        }[]
      }
      discord_request_mplus_join: {
        Args: {
          p_discord_id: string
          p_group_id: number
          p_player_id: number
          p_remind_minutes: number
          p_role: string
        }
        Returns: undefined
      }
      discord_save_sims: {
        Args: {
          p_character_name: string
          p_character_realm: string
          p_class_spec_id: number
          p_discord_id: string
          p_fight_length: number
          p_fight_style: string
          p_player_id: number
          p_report_id: string
          p_simmed_at: string
          p_sims: Json
          p_source: string
          p_target_count: number
          p_team_id: number
        }
        Returns: number
      }
      discord_set_leave: {
        Args: {
          p_discord_id: string
          p_ends_on: string
          p_reason: string
          p_starts_on: string
          p_team_id: number
        }
        Returns: undefined
      }
      discord_set_mplus_reminder: {
        Args: {
          p_discord_id: string
          p_group_id: number
          p_minutes: number
          p_player_id: number
        }
        Returns: undefined
      }
      discord_set_rsvp: {
        Args: {
          p_discord_id: string
          p_note?: string
          p_raid_date: string
          p_status: string
          p_team_id: number
        }
        Returns: undefined
      }
      discord_start_mplus_group: {
        Args: {
          p_armor_type: string
          p_discord_id: string
          p_dungeon_id: number
          p_key_max: number
          p_key_min: number
          p_need_dps: number
          p_need_healer: number
          p_need_tank: number
          p_note: string
          p_player_id: number
          p_remind_minutes: number
          p_role: string
          p_starts_at: string
        }
        Returns: number
      }
      discord_submit_boe_found: {
        Args: {
          p_character?: string
          p_discord_id: string
          p_donate?: boolean
          p_item: string
          p_note?: string
          p_team_id: number
          p_track: string
          p_upgrade_rank: string
        }
        Returns: {
          finder: string
          id: number
          item: string
        }[]
      }
      discord_submit_self_received: {
        Args: {
          p_discord_id: string
          p_item: string
          p_myth_top?: boolean
          p_note?: string
          p_slot?: string
          p_source: string
          p_team_id: number
          p_track: string
        }
        Returns: {
          auto_approved: boolean
          item: string
          slot: string
        }[]
      }
      earlier_characters: {
        Args: { p_team_id: number }
        Returns: {
          earlier_player_id: number
          player_id: number
        }[]
      }
      end_team_leave: { Args: { p_team_member_id: number }; Returns: undefined }
      extend_recruit_trial: {
        Args: { p_application_id: number; p_reason: string }
        Returns: string
      }
      fill_raid_night: {
        Args: { p_raid_date: string; p_team_id: number }
        Returns: number
      }
      fill_upcoming_raid_nights: { Args: never; Returns: number }
      flag_bis_list_changed: {
        Args: {
          p_name_realm: string
          p_player_note?: string
          p_team_id: number
        }
        Returns: number
      }
      format_boe_gold: { Args: { n: number }; Returns: string }
      free_name_label: {
        Args: { p_name_realm: string; p_team_id: number }
        Returns: string
      }
      from_mythic_kill: {
        Args: { l: Database["public"]["Tables"]["rclc_loot"]["Row"] }
        Returns: boolean
      }
      game_part_newer: { Args: { p_new: Json; p_old: Json }; Returns: Json }
      generate_priority_order: {
        Args: {
          p_item_id: number
          p_season: string
          p_sim_gains?: Json
          p_team_id: number
          p_track: string
        }
        Returns: {
          name_realm: string
          player_id: number
          role: string
          status_label: string
          weighted_total: number
          wishlist_status: string
        }[]
      }
      get_own_signup: {
        Args: { p_season?: string; p_team_id: number }
        Returns: {
          class: string
          id: number
          is_backup_healer: boolean
          is_backup_tank: boolean
          main_swap: boolean
          off_specs: string
          player_note: string
          season: string
          signup_name_realm: string
          spec: string
          status: string
          submitted_at: string
          swap_class: string
          swap_from_name_realm: string
          swap_spec: string
        }[]
      }
      give_member_name: {
        Args: { p_team_member_id: number }
        Returns: undefined
      }
      guild_active_recruiters: {
        Args: { p_guild_key: string }
        Returns: {
          code: string
          name: string
        }[]
      }
      guild_creation_open: { Args: never; Returns: boolean }
      guild_discord_post_channel: {
        Args: { p_guild_id: number; p_kind: string }
        Returns: {
          channel_id: string
          server_id: string
        }[]
      }
      guild_discord_settings: { Args: { p_guild_id: number }; Returns: Json }
      guild_members: {
        Args: { p_guild_id: number }
        Returns: {
          battletag: string
          characters: string[]
          discord_name: string
          display_name: string
          is_you: boolean
          last_sign_in: string
          main: string
          person_id: number
          rank: string
          teams: Json
        }[]
      }
      guild_person_name: {
        Args: { p_guild_id: number; p_person_id: number }
        Returns: string
      }
      guild_person_public_name: {
        Args: { p_guild_id: number; p_person_id: number }
        Returns: string
      }
      guild_public_name: {
        Args: { p_guild_key: string }
        Returns: {
          guild_key: string
          name: string
        }[]
      }
      guild_recruiter_list: {
        Args: { p_guild_id: number }
        Returns: {
          active: boolean
          code: string
          display_name: string
          in_guild: boolean
          person_id: number
        }[]
      }
      guild_welcome_back: {
        Args: { p_team_id: number }
        Returns: {
          marked_at: string
          marked_by: string
          name: string
          officer_record: boolean
          teams: string
          watch_note: string
          welcome_back: boolean
          why_not: string
        }[]
      }
      has_guild_permission: {
        Args: { p_guild_id: number; p_permission: string }
        Returns: boolean
      }
      has_team_permission: {
        Args: { p_permission: string; p_team_id: number }
        Returns: boolean
      }
      hold_team_member: {
        Args: { p_team_member_id: number }
        Returns: undefined
      }
      import_rclc_loot: {
        Args: { p_rows: Json; p_season: string; p_team_id: number }
        Returns: Json
      }
      in_guild: {
        Args: { p_guild_id: number; p_person_id: number }
        Returns: boolean
      }
      is_any_team_officer: { Args: never; Returns: boolean }
      is_boe_manager: { Args: never; Returns: boolean }
      is_guild_officer: { Args: never; Returns: boolean }
      is_optional_raid_night: {
        Args: { p_raid_date: string; p_team_id: number }
        Returns: boolean
      }
      is_own_player: { Args: { p_player_id: number }; Returns: boolean }
      is_site_admin: { Args: never; Returns: boolean }
      is_staff: { Args: never; Returns: boolean }
      is_team_leader_anywhere: { Args: never; Returns: boolean }
      kills_before_night: {
        Args: {
          p_difficulty: string
          p_encounter_id: number
          p_raid_date: string
          p_team_id: number
        }
        Returns: {
          created_at: string
          difficulty: string
          encounter_id: number
          fight_id: number
          id: number
          raid_date: string
          report_code: string
          report_started_at: string
          team_id: number
        }[]
        SetofOptions: {
          from: "*"
          to: "team_raid_kills"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      lineup_picks_norm: {
        Args: { p_picks: Json; p_team_id: number }
        Returns: {
          character_id: number
          class_spec_id: number
          player_id: number
        }[]
      }
      link_battlenet_roster_characters: {
        Args: { p_characters: Json; p_person_id: number }
        Returns: {
          name_realm: string
          outcome: string
          player_id: number
          team_id: number
        }[]
      }
      lockout_start_at: { Args: { p_at: string }; Returns: string }
      lockout_week_start: { Args: { p_raid_date: string }; Returns: string }
      log_killed_boss_skips: {
        Args: { p_boss_ids: number[] }
        Returns: undefined
      }
      loot_award_counts_as: {
        Args: { p_response: string; p_team_id: number }
        Returns: string
      }
      loot_history_open: { Args: { p_team_id: number }; Returns: boolean }
      loot_response_counts_as: {
        Args: { p_response: string; p_team_id: number }
        Returns: string
      }
      mark_not_welcome_back: {
        Args: { p_team_id: number; p_team_member_id: number; p_why_not: string }
        Returns: undefined
      }
      mark_recruit_joined: {
        Args: { p_application_id: number }
        Returns: undefined
      }
      mark_recruit_not_joining: {
        Args: { p_application_id: number; p_detail: string; p_reason: string }
        Returns: undefined
      }
      mplus_group_path: {
        Args: { p_group_id: number; p_team_id: number }
        Returns: string
      }
      my_active_player_ids: { Args: never; Returns: number[] }
      my_applications: { Args: never; Returns: Json }
      my_audit_character_keys: { Args: never; Returns: string[] }
      my_discord_dm_state: { Args: never; Returns: string }
      my_guild_ids: { Args: never; Returns: number[] }
      my_guild_officer_team_ids: { Args: never; Returns: number[] }
      my_guild_permission_team_ids: {
        Args: { p_permission: string }
        Returns: number[]
      }
      my_guild_team_ids: { Args: never; Returns: number[] }
      my_leader_team_ids: { Args: never; Returns: number[] }
      my_loot_import_team_ids: { Args: never; Returns: number[] }
      my_officer_team_ids: { Args: never; Returns: number[] }
      my_permission_team_ids: {
        Args: { p_permission: string }
        Returns: number[]
      }
      my_permissions: {
        Args: { p_guild_id?: number; p_team_id?: number }
        Returns: Json
      }
      my_person_id: { Args: never; Returns: number }
      my_player_ids: { Args: never; Returns: number[] }
      my_recruiter_code: { Args: { p_guild_id: number }; Returns: string }
      my_recruiter_teams: { Args: { p_guild_id: number }; Returns: Json }
      my_recruits: { Args: never; Returns: Json }
      my_sync_devices: {
        Args: never
        Returns: {
          id: number
          last_used_at: string
          linked_at: string
          name: string
          system: string
        }[]
      }
      my_team_role: { Args: { p_team_id: number }; Returns: string }
      my_wishlist_signup_ids: { Args: never; Returns: number[] }
      new_url_code: { Args: never; Returns: string }
      notify_player: {
        Args: { p_message: string; p_player_id: number }
        Returns: number
      }
      officer_set_rsvp: {
        Args: {
          p_note: string
          p_player_id: number
          p_raid_date: string
          p_status: string
          p_team_id: number
        }
        Returns: undefined
      }
      only_guild_id: { Args: never; Returns: number }
      person_for_discord_id: { Args: { p_discord_id: string }; Returns: number }
      person_guild_ids: { Args: { p_person_id: number }; Returns: number[] }
      person_owns_player: {
        Args: { p_person_id: number; p_player_id: number }
        Returns: boolean
      }
      plan_raid_night: {
        Args: { p_raid_date: string; p_team_id: number }
        Returns: number
      }
      player_priority_places: {
        Args: { p_player_id: number; p_season: string }
        Returns: {
          item_id: number
          place: number
          total: number
          track: string
        }[]
      }
      preview_signup_promotion: {
        Args: { p_season: string; p_team_id: number }
        Returns: Json
      }
      promote_season_signups: {
        Args: {
          p_archive_player_ids?: number[]
          p_expected: string
          p_season: string
          p_team_id: number
        }
        Returns: undefined
      }
      queue_discord_post: {
        Args: {
          p_action: string
          p_kind: string
          p_payload: Json
          p_team_id: number
        }
        Returns: undefined
      }
      queue_signup_digests: { Args: never; Returns: undefined }
      raid_night_from_groups: {
        Args: { p_plan: string; p_raid_date: string; p_team_id: number }
        Returns: Json
      }
      raid_night_info: {
        Args: { p_raid_date: string; p_team_id: number }
        Returns: {
          difficulty: string
          exists: boolean
          is_optional: boolean
          start_time: string
          timezone: string
        }[]
      }
      raid_night_plans: {
        Args: { p_raid_date: string; p_team_id: number }
        Returns: string[]
      }
      raid_today: { Args: never; Returns: string }
      rebuild_team_raid_progress: {
        Args: { p_team_id: number }
        Returns: undefined
      }
      record_boe_found: {
        Args: {
          p_donate: boolean
          p_finder_discord_id: string
          p_item_name: string
          p_name_realm: string
          p_note: string
          p_player_id: number
          p_team_id: number
          p_track: string
          p_upgrade_rank: string
        }
        Returns: number
      }
      record_character_sim: {
        Args: {
          p_actor_uid: string
          p_character_name: string
          p_character_realm: string
          p_class_spec_id: number
          p_difficulty: string
          p_fight_length: number
          p_fight_style: string
          p_person_id: number
          p_player_id: number
          p_report_id: string
          p_results: Json
          p_simmed_at: string
          p_source: string
          p_target_count: number
        }
        Returns: number
      }
      record_not_welcome_back: {
        Args: { p_team_id: number; p_team_member_id: number; p_why_not: string }
        Returns: undefined
      }
      record_raid_night_participation: {
        Args: {
          p_encounter_id: number
          p_plan?: string
          p_player_ids: number[]
          p_raid_date: string
          p_team_id: number
        }
        Returns: number
      }
      record_self_received: {
        Args: {
          p_actor_uid: string
          p_item_name: string
          p_myth_top: boolean
          p_name_realm: string
          p_note: string
          p_person_id: number
          p_slot: string
          p_source: string
          p_team_id: number
          p_track: string
        }
        Returns: {
          auto_approved: boolean
          id: number
        }[]
      }
      recruit_access: { Args: { p_team_id: number }; Returns: string }
      recruit_actor_access: {
        Args: { p_person_id: number; p_team_id: number }
        Returns: string
      }
      recruit_add_note: {
        Args: {
          p_actor: number
          p_application_id: number
          p_body: string
          p_source: string
        }
        Returns: number
      }
      recruit_close: {
        Args: {
          p_actor: number
          p_application_id: number
          p_reason: string
          p_status: string
        }
        Returns: undefined
      }
      recruit_lock: {
        Args: { p_actor: number; p_application_id: number }
        Returns: {
          answers: Json
          applicant_last_message_at: string | null
          applied_at: string
          character_id: number | null
          class_name: string | null
          closed_at: string | null
          discord_channel_id: string | null
          discord_officer_message_id: string | null
          discord_thread_id: string | null
          id: number
          item_level: number | null
          logs_best_average: number | null
          logs_median_average: number | null
          mplus_score: number | null
          mythic_bosses_killed: number | null
          name_realm: string
          officers_last_message_at: string | null
          other_specs: string[]
          person_id: number | null
          recruiter_code: string | null
          recruiter_person_id: number | null
          sent_by: string
          sent_by_name: string | null
          source: string
          spec_name: string | null
          status: string
          team_id: number
          ticket_closed_at: string | null
          ticket_deleted_at: string | null
          ticket_save_failures: number
          ticket_saved_at: string | null
          time_zone: string | null
          trial_ends_on: string | null
          trial_player_id: number | null
          trial_starts_on: string | null
          trial_team_member_id: number | null
        }
        SetofOptions: {
          from: "*"
          to: "recruit_applications"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      recruit_log: {
        Args: {
          p_action: string
          p_actor: number
          p_application_id: number
          p_detail: Json
          p_team_id: number
        }
        Returns: undefined
      }
      recruit_reason_words: { Args: { p_reason: string }; Returns: string }
      recruit_record: { Args: { p_application_id: number }; Returns: Json }
      recruit_reopen: {
        Args: { p_actor: number; p_application_id: number }
        Returns: undefined
      }
      recruit_trial_bot_actor: {
        Args: { p_actor_discord_id: string; p_application_id: number }
        Returns: number
      }
      recruit_trial_extend: {
        Args: { p_actor: number; p_application_id: number; p_reason: string }
        Returns: string
      }
      recruit_trial_joined: {
        Args: { p_actor: number; p_application_id: number }
        Returns: undefined
      }
      recruit_trial_not_joining: {
        Args: {
          p_actor: number
          p_application_id: number
          p_detail: string
          p_reason: string
        }
        Returns: undefined
      }
      recruit_trial_site_actor: {
        Args: { p_application_id: number }
        Returns: number
      }
      recruit_trial_start: {
        Args: { p_actor: number; p_application_id: number }
        Returns: number
      }
      recruiter_for_code: {
        Args: { p_code: string; p_guild_key: string }
        Returns: Json
      }
      redeem_sync_link_code: {
        Args: { p_code: string; p_verifier: string }
        Returns: Json
      }
      remove_expired_invite_links: { Args: never; Returns: number }
      remove_mplus_member: {
        Args: { p_group_id: number; p_player_id: number }
        Returns: undefined
      }
      remove_team_discord_signup_sheet: {
        Args: { p_sheet_id: number; p_team_id: number }
        Returns: undefined
      }
      reopen_recruit: { Args: { p_application_id: number }; Returns: undefined }
      replace_boss_setups: {
        Args: { p_encounter_id: number; p_rows: Json }
        Returns: undefined
      }
      request_main_swap: {
        Args: {
          p_character_id: number
          p_class_spec_id: number
          p_note?: string
          p_team_id: number
        }
        Returns: number
      }
      request_mplus_join: {
        Args: {
          p_group_id: number
          p_player_id: number
          p_remind_minutes?: number
          p_role: string
        }
        Returns: undefined
      }
      resolve_actor_name: {
        Args: { p_actor_id: string; p_team_id: number }
        Returns: string
      }
      resolve_address: {
        Args: {
          p_guild_key: string
          p_player_code?: string
          p_team_key?: string
        }
        Returns: {
          guild_id: number
          guild_key: string
          is_canonical: boolean
          player_code: string
          player_id: number
          team_id: number
          team_key: string
        }[]
      }
      resolve_boe_finder_discord_id: {
        Args: { p_boe_id: number }
        Returns: string
      }
      resolve_discord_display_name: {
        Args: { p_actor_id: string; p_team_id: number }
        Returns: string
      }
      resolve_person: { Args: { p_discord_id: string }; Returns: Json }
      restore_player: {
        Args: {
          p_class_spec_id?: number
          p_is_trial?: boolean
          p_join_date?: string
          p_name_realm?: string
          p_nickname?: string
          p_player_id: number
        }
        Returns: boolean
      }
      restore_team_member: {
        Args: { p_team_id: number; p_team_member_id: number }
        Returns: boolean
      }
      review_main_swap_request: {
        Args: { p_approve: boolean; p_note?: string; p_request_id: number }
        Returns: number
      }
      rsvp_answer_off: {
        Args: { p_status: string; p_team_id: number }
        Returns: boolean
      }
      same_lineup_picks: { Args: { a: Json; b: Json }; Returns: boolean }
      same_player_set: { Args: { a: number[]; b: number[] }; Returns: boolean }
      save_battlenet_characters: {
        Args: { p_characters: Json; p_person_id: number }
        Returns: {
          blizzard_id: number
          class_name: string | null
          game: string
          id: number
          item_level: number | null
          level: number | null
          name: string
          name_realm: string | null
          name_realm_key: string | null
          person_id: number
          realm: string | null
          realm_slug: string | null
          ruleset: string | null
          saved_at: string
          spec_name: string | null
          surname: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "characters"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      save_character_sim: {
        Args: {
          p_character_name: string
          p_character_realm: string
          p_class_spec_id: number
          p_difficulty: string
          p_fight_length: number
          p_fight_style: string
          p_player_id: number
          p_report_id: string
          p_results: Json
          p_simmed_at: string
          p_source: string
          p_target_count: number
        }
        Returns: number
      }
      save_mplus_reminder: {
        Args: {
          p_group_id: number
          p_minutes: number
          p_person_id: number
          p_player_id: number
        }
        Returns: undefined
      }
      save_priority_order: {
        Args: {
          p_item_id: number
          p_player_ids: Json
          p_season: string
          p_team_id: number
          p_track: string
        }
        Returns: number
      }
      save_team_application_questions: {
        Args: { p_questions: Json; p_starters: Json; p_team_id: number }
        Returns: undefined
      }
      save_team_discord_signup_sheet: {
        Args: {
          p_channel_id: string
          p_hours_before: number
          p_keep_raids_posted: number
          p_ping_role_id: string
          p_raid_days: number[]
          p_sheet_id: number
          p_team_id: number
        }
        Returns: number
      }
      save_team_leave: {
        Args: {
          p_actor_person: number
          p_actor_uid: string
          p_ends_on: string
          p_manager: boolean
          p_reason: string
          p_starts_on: string
          p_team_member_id: number
        }
        Returns: undefined
      }
      save_team_recruiting: {
        Args: { p_changes: Json; p_team_id: number }
        Returns: undefined
      }
      save_team_viserio_key: {
        Args: {
          p_added_by: number
          p_api_key: string
          p_group_id: string
          p_group_name: string
          p_team_id: number
        }
        Returns: undefined
      }
      season_crest_cap: {
        Args: { p_season: string; p_track: string; p_week: string }
        Returns: number
      }
      season_enchant_slots_on: {
        Args: { p_day: string; p_season: string }
        Returns: string[]
      }
      season_vault: {
        Args: {
          p_delves: Json
          p_mplus_runs: Json
          p_raid_kills: Json
          p_season: string
        }
        Returns: Json
      }
      self_received_choices: {
        Args: { p_player_id: number }
        Returns: {
          is_placeholder: boolean
          item_name: string
          pick: string
          shown_name: string
          slot: string
        }[]
      }
      send_application: {
        Args: {
          p_answers: Json
          p_character_id: number
          p_friend_name: string
          p_other_specs?: string[]
          p_recruiter_code: string
          p_team_id: number
          p_time_zone: string
        }
        Returns: number
      }
      set_boe_payout_settings: {
        Args: {
          p_floor: number
          p_guild_id?: number
          p_member_rate_pct?: number
          p_pivot: number
        }
        Returns: undefined
      }
      set_boss_group: {
        Args: {
          p_encounter_id: number
          p_expected_picks?: Json
          p_expected_player_ids?: number[]
          p_picks?: Json
          p_plan?: string
          p_player_ids: number[]
          p_team_id: number
        }
        Returns: number
      }
      set_boss_role_targets: {
        Args: {
          p_encounter_id: number
          p_healers?: number
          p_melee?: number
          p_ranged?: number
          p_tanks?: number
          p_team_id: number
        }
        Returns: undefined
      }
      set_encounter_cap: {
        Args: { p_cap?: number; p_encounter_id: number }
        Returns: undefined
      }
      set_guild_boe_sales: {
        Args: { p_guild_id: number; p_on: boolean }
        Returns: undefined
      }
      set_guild_discord_post: {
        Args: {
          p_channel_id: string
          p_guild_id: number
          p_kind: string
          p_server_id: string
        }
        Returns: undefined
      }
      set_guild_officer_bios: {
        Args: { p_bios: Json; p_guild_id?: number }
        Returns: Json
      }
      set_guild_rank: {
        Args: { p_guild_id: number; p_person_id: number; p_rank: string }
        Returns: undefined
      }
      set_guild_rank_permissions: {
        Args: { p_changes: Json; p_guild_id: number }
        Returns: undefined
      }
      set_guild_recruiter: {
        Args: { p_guild_id: number; p_on: boolean; p_person_id: number }
        Returns: string
      }
      set_guild_team_order: {
        Args: { p_guild_id: number; p_team_ids: number[] }
        Returns: undefined
      }
      set_lineup_raider_order: {
        Args: { p_player_ids: number[]; p_role: string; p_team_id: number }
        Returns: undefined
      }
      set_lineup_role_targets: {
        Args: { p_healers: number; p_tanks: number; p_team_id: number }
        Returns: undefined
      }
      set_loot_responses: {
        Args: { p_responses: Json; p_team_id: number }
        Returns: Json
      }
      set_mplus_reminder: {
        Args: { p_group_id: number; p_minutes: number; p_player_id: number }
        Returns: undefined
      }
      set_own_missing_spec: {
        Args: { p_class_spec_id: number; p_player_id: number }
        Returns: undefined
      }
      set_own_rsvp: {
        Args: {
          p_note?: string
          p_raid_date: string
          p_status: string
          p_team_id: number
        }
        Returns: undefined
      }
      set_raid_night_boss_order: {
        Args: {
          p_encounter_ids: number[]
          p_expected_ids: number[]
          p_plan?: string
          p_raid_date: string
          p_team_id: number
        }
        Returns: undefined
      }
      set_raid_night_boss_skipped: {
        Args: {
          p_encounter_id: number
          p_plan?: string
          p_raid_date: string
          p_skipped: boolean
          p_team_id: number
        }
        Returns: undefined
      }
      set_raid_night_lineup: {
        Args: {
          p_encounter_id: number
          p_expected_picks?: Json
          p_expected_player_ids?: number[]
          p_picks?: Json
          p_plan?: string
          p_player_ids: number[]
          p_raid_date: string
          p_team_id: number
        }
        Returns: number
      }
      set_rare_item: {
        Args: {
          p_item_id: number
          p_rare: boolean
          p_season: string
          p_team_id: number
        }
        Returns: undefined
      }
      set_report_kind: {
        Args: { p_kind: string; p_report_code: string; p_team_id: number }
        Returns: undefined
      }
      set_team_archived: {
        Args: { p_archived: boolean; p_team_id: number }
        Returns: undefined
      }
      set_team_attendance_shares: {
        Args: { p_mode: string; p_shares: Json; p_team_id: number }
        Returns: undefined
      }
      set_team_attendance_tentative: {
        Args: { p_status: string; p_team_id: number }
        Returns: Json
      }
      set_team_audit_rules: {
        Args: { p_enchant_check: string; p_team_id: number; p_vault_rule: Json }
        Returns: Json
      }
      set_team_boss_order: {
        Args: {
          p_encounter_ids: number[]
          p_expected_ids: number[]
          p_team_id: number
        }
        Returns: undefined
      }
      set_team_discord_after_raid: {
        Args: { p_after_raid: string; p_team_id: number }
        Returns: undefined
      }
      set_team_discord_post: {
        Args: {
          p_channel_id: string
          p_kind: string
          p_ping_role_id: string
          p_team_id: number
        }
        Returns: undefined
      }
      set_team_discord_quiet_hours: {
        Args: {
          p_end: string
          p_start: string
          p_team_id: number
          p_timezone: string
        }
        Returns: undefined
      }
      set_team_discord_server: {
        Args: { p_server_id: string; p_team_id: number }
        Returns: undefined
      }
      set_team_leave: {
        Args: {
          p_ends_on: string
          p_reason: string
          p_starts_on: string
          p_team_member_id: number
        }
        Returns: undefined
      }
      set_team_officer_bios: {
        Args: { p_bios: Json; p_team_id: number }
        Returns: Json
      }
      set_team_rank: {
        Args: { p_rank: string; p_team_id: number; p_team_member_id: number }
        Returns: undefined
      }
      set_team_rank_permissions: {
        Args: { p_changes: Json; p_team_id: number }
        Returns: undefined
      }
      set_team_recruiting_spots: {
        Args: { p_spots: Json; p_team_id: number }
        Returns: undefined
      }
      set_team_rsvp_off: {
        Args: { p_off: string[]; p_team_id: number }
        Returns: Json
      }
      set_team_rsvp_post: {
        Args: {
          p_channel_id: string
          p_hours: number
          p_ping_role_id: string
          p_team_id: number
          p_time: string
          p_timezone: string
          p_when: string
        }
        Returns: undefined
      }
      set_team_season: {
        Args: {
          p_season_code: string
          p_signups_open?: boolean
          p_team_id: number
          p_wishlist_open?: boolean
        }
        Returns: {
          id: number
          season_code: string
          signups_open: boolean
          team_id: number
          updated_at: string
          wishlist_open: boolean
        }
        SetofOptions: {
          from: "*"
          to: "team_seasons"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      set_team_setting: {
        Args: { p_skip_audit?: boolean; p_team_id: number; p_updates: Json }
        Returns: Json
      }
      set_team_sims_reminder: {
        Args: {
          p_channel_id: string
          p_team_id: number
          p_time: string
          p_timezone: string
          p_weekdays: number[]
        }
        Returns: undefined
      }
      set_team_unlisted: {
        Args: { p_team_id: number; p_unlisted: boolean }
        Returns: undefined
      }
      set_team_weekly_lineup_post: {
        Args: {
          p_channel_id: string
          p_ping_role_id: string
          p_team_id: number
          p_time: string
          p_timezone: string
          p_weekday: number
        }
        Returns: undefined
      }
      set_viserio_lineup_setups: {
        Args: { p_setups: string; p_team_id: number }
        Returns: undefined
      }
      set_welcome_back: {
        Args: {
          p_team_id: number
          p_team_member_id: number
          p_watch_note?: string
        }
        Returns: undefined
      }
      signup_promotion_plan: {
        Args: { p_season: string; p_team_id: number }
        Returns: Json
      }
      signup_wishlist_open: { Args: { p_signup_id: number }; Returns: boolean }
      signup_wishlist_rank_locked: {
        Args: { p_signup_id: number }
        Returns: boolean
      }
      sim_setup_label: {
        Args: {
          p_fight_length: number
          p_fight_style: string
          p_target_count: number
        }
        Returns: string
      }
      skip_bosses_for_kills: {
        Args: { p_kill_ids: number[] }
        Returns: undefined
      }
      staff_accept_invite: { Args: { p_code: string }; Returns: string }
      staff_approve: { Args: { p_invite_id: number }; Returns: undefined }
      staff_list: {
        Args: never
        Returns: {
          discord_id: string
          display_name: string
          expires_at: string
          id: number
          kind: string
          person_id: number
          rank: string
        }[]
      }
      staff_make_invite: { Args: { p_rank: string }; Returns: string }
      staff_rank: { Args: never; Returns: string }
      staff_remove: { Args: { p_person_id: number }; Returns: undefined }
      staff_turn_down: { Args: { p_invite_id: number }; Returns: undefined }
      start_mplus_group: {
        Args: {
          p_armor_type: string
          p_dungeon_id: number
          p_key_max: number
          p_key_min: number
          p_need_dps: number
          p_need_healer: number
          p_need_tank: number
          p_note: string
          p_person_id: number
          p_player_id: number
          p_remind_minutes: number
          p_role: string
          p_starts_at: string
        }
        Returns: number
      }
      start_recruit_trial: {
        Args: { p_application_id: number }
        Returns: number
      }
      stop_team_leave: {
        Args: {
          p_actor_person: number
          p_actor_uid: string
          p_manager: boolean
          p_team_member_id: number
        }
        Returns: undefined
      }
      submit_bis_link: {
        Args: {
          p_bis_link: string
          p_name_realm: string
          p_player_note?: string
          p_team_id: number
        }
        Returns: number
      }
      submit_boe_found: {
        Args: {
          p_donate?: boolean
          p_item_name: string
          p_name_realm: string
          p_note?: string
          p_team_id: number
          p_track?: string
          p_upgrade_rank?: string
        }
        Returns: number
      }
      submit_mplus_exclusion: {
        Args: {
          p_name_realm: string
          p_raiderio_url?: string
          p_reason?: string
          p_team_id: number
        }
        Returns: number
      }
      submit_season_signup: {
        Args: {
          p_class: string
          p_main_swap?: boolean
          p_name_realm: string
          p_off_specs?: string
          p_player_note?: string
          p_season?: string
          p_spec: string
          p_swap_from_name_realm?: string
          p_team_id: number
        }
        Returns: number
      }
      submit_self_received: {
        Args: {
          p_item_name: string
          p_myth_top?: boolean
          p_name_realm: string
          p_note?: string
          p_slot?: string
          p_source?: string
          p_team_id: number
          p_track?: string
        }
        Returns: {
          auto_approved: boolean
          id: number
        }[]
      }
      sync_device_access: { Args: { p_key: string }; Returns: Json }
      sync_export: {
        Args: { p_person_id: number; p_team_id: number }
        Returns: Json
      }
      sync_upload_loot: {
        Args: { p_person_id: number; p_rows: Json; p_team_id: number }
        Returns: Json
      }
      team_application_form: { Args: { p_team_id: number }; Returns: Json }
      team_application_question_list: {
        Args: { p_team_id: number }
        Returns: Json
      }
      team_application_questions: { Args: { p_team_id: number }; Returns: Json }
      team_battlenet_connections: {
        Args: { p_team_id: number }
        Returns: {
          team_member_id: number
        }[]
      }
      team_boss_setups: { Args: { p_team_id: number }; Returns: Json }
      team_discord_activity: {
        Args: { p_limit?: number; p_team_id: number }
        Returns: Json
      }
      team_discord_settings: { Args: { p_team_id: number }; Returns: Json }
      team_invite_link_join: {
        Args: { p_blizzard_id: number; p_code: string }
        Returns: string
      }
      team_invite_link_reset: {
        Args: { p_expires_at?: string; p_team_id: number }
        Returns: {
          code: string
          created_at: string
          expires_at: string | null
          team_id: number
          updated_at: string | null
        }
        SetofOptions: {
          from: "*"
          to: "team_invite_links"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      team_invite_link_resolve: {
        Args: { p_code: string }
        Returns: {
          guild_id: number
          guild_name: string
          team_id: number
          team_name: string
          team_slug: string
        }[]
      }
      team_invite_link_revoke: {
        Args: { p_team_id: number }
        Returns: undefined
      }
      team_loot_history: {
        Args: { p_team_id: number }
        Returns: {
          armor_type: string
          awarded_at: string
          boss: string
          icon: string
          id: number
          is_ptr: boolean
          item_id: number
          item_name: string
          response: string
          season: string
          slot: string
          team_id: number
          track: string
          wow_item_id: number
        }[]
      }
      team_main_pulls: {
        Args: { p_encounter_id?: number; p_team_id: number }
        Returns: {
          boss_percentage: number | null
          created_at: string
          difficulty: string
          encounter_id: number
          ended_at: string
          fight_id: number
          fight_percentage: number | null
          kill: boolean
          last_phase: number | null
          last_phase_is_intermission: boolean | null
          report_code: string
          started_at: string
          team_id: number
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "team_raid_fights"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      team_member_accounts: {
        Args: { p_team_id: number }
        Returns: {
          battlenet: boolean
          battletag: string
          discord: boolean
          discord_username: string
          team_member_id: number
        }[]
      }
      team_member_name: {
        Args: { p_team_id: number; p_team_member_id: number }
        Returns: string
      }
      team_member_ranks: {
        Args: { p_team_id: number }
        Returns: {
          battletag: string
          display_name: string
          is_you: boolean
          rank: string
          signed_in: boolean
          team_member_id: number
        }[]
      }
      team_open_roster_join: {
        Args: { p_blizzard_id: number; p_team_id: number }
        Returns: string
      }
      team_pull_order: { Args: { p_team_id: number }; Returns: number[] }
      team_raid_pulls: {
        Args: { p_encounter_id: number; p_team_id: number }
        Returns: {
          boss_percentage: number
          difficulty: string
          fight_id: number
          kill: boolean
          last_phase: number
          last_phase_is_intermission: boolean
          raid_date: string
          report_code: string
          started_at: string
        }[]
      }
      team_recruiting_page: {
        Args: { p_guild_key: string; p_team_key?: string }
        Returns: Json
      }
      team_recruiting_settings: { Args: { p_team_id: number }; Returns: Json }
      team_recruiting_spot_list: { Args: { p_team_id: number }; Returns: Json }
      team_recruits: { Args: { p_team_id: number }; Returns: Json }
      team_rsvp_answers: {
        Args: { p_from: string; p_team_id: number; p_to: string }
        Returns: {
          player_id: number
          raid_date: string
          status: string
          updated_at: string
        }[]
      }
      team_season_start: {
        Args: { p_season?: string; p_team_id: number }
        Returns: string
      }
      team_sends_lineups_to_viserio: {
        Args: { p_team_id: number }
        Returns: boolean
      }
      team_takes_applications: { Args: { p_team_id: number }; Returns: boolean }
      team_ticket_viewers: {
        Args: { p_team_id: number }
        Returns: {
          discord_linked: boolean
          display_name: string
          viewer_group: string
        }[]
      }
      team_unnamed_members: {
        Args: { p_team_id: number }
        Returns: {
          battletag: string
          character_name: string
          discord_name: string
          team_member_id: number
        }[]
      }
      team_viserio_settings: { Args: { p_team_id: number }; Returns: Json }
      team_welcome_back: {
        Args: { p_team_id: number }
        Returns: {
          marked_at: string
          marked_by: string
          officer_record: boolean
          team_member_id: number
          watch_note: string
          welcome_back: boolean
          why_not: string
        }[]
      }
      text_items_match: {
        Args: { p_items: string[]; p_pattern: string }
        Returns: boolean
      }
      transfer_guild_ownership: {
        Args: { p_guild_id: number; p_person_id: number }
        Returns: undefined
      }
      unlink_sync_device: { Args: { p_device_id: number }; Returns: undefined }
      update_own_signup: {
        Args: {
          p_class: string
          p_main_swap?: boolean
          p_name_realm: string
          p_off_specs?: string
          p_player_note?: string
          p_signup_id: number
          p_spec: string
          p_swap_from_name_realm?: string
        }
        Returns: number
      }
      update_team: {
        Args: { p_key: string; p_name: string; p_team_id: number }
        Returns: undefined
      }
      upload_game_data: {
        Args: { p_data: Json; p_person_id: number }
        Returns: Json
      }
      upload_rclc_loot: {
        Args: { p_rows: Json; p_season: string; p_team_id: number }
        Returns: Json
      }
      viserio_block: {
        Args: { p_team_id: number; p_until: string }
        Returns: undefined
      }
      viserio_claim_send: { Args: { p_team_id: number }; Returns: string }
      viserio_connection: { Args: { p_team_id: number }; Returns: Json }
      viserio_finish_send: {
        Args: {
          p_blocked_until: string
          p_claim: string
          p_error: string
          p_team_id: number
        }
        Returns: undefined
      }
      viserio_pending: { Args: { p_team_id: number }; Returns: Json }
      viserio_queue_team: { Args: { p_team_id: number }; Returns: undefined }
      viserio_replace_key: {
        Args: {
          p_added_by: number
          p_api_key: string
          p_group_id: string
          p_group_name: string
          p_team_id: number
        }
        Returns: boolean
      }
      wishlist_setup_status: {
        Args: { p_team_id: number }
        Returns: {
          bis_link: string
          discord_id: string
          missing_bis_rows: string[]
          name_realm: string
          player_id: number
          season: string
          season_name: string
          wishlist_count: number
        }[]
      }
      withdraw_application: {
        Args: { p_application_id: number }
        Returns: undefined
      }
      write_audit_log: {
        Args: {
          p_action: string
          p_detail?: Json
          p_target_id?: number
          p_target_type?: string
          p_team_id: number
        }
        Returns: number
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

