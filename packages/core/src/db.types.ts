
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "athlete_tests": {
                  Row: {
                    "athlete_id": string,"created_at": string,"exercise_id": string | null,"id": string,"kind": string,"notes": string | null,"recorded_by": string | null,"tested_on": string,"unit": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id": string,"created_at"?: string,"exercise_id"?: string | null,"id"?: string,"kind": string,"notes"?: string | null,"recorded_by"?: string | null,"tested_on"?: string,"unit": string,"value": number
                  }
                  Update: {
                    "athlete_id"?: string,"created_at"?: string,"exercise_id"?: string | null,"id"?: string,"kind"?: string,"notes"?: string | null,"recorded_by"?: string | null,"tested_on"?: string,"unit"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "athlete_tests_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "athlete_tests_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "athlete_tests_recorded_by_fkey"
      columns: ["recorded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"block_items": {
                  Row: {
                    "block_id": string,"exercise_id": string,"id": string,"notes": string | null,"position": number,"program_id": string,"rest_s": number | null,"sets": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "block_id": string,"exercise_id": string,"id"?: string,"notes"?: string | null,"position"?: number,"program_id": string,"rest_s"?: number | null,"sets"?: NonNullable<Json>
                  }
                  Update: {
                    "block_id"?: string,"exercise_id"?: string,"id"?: string,"notes"?: string | null,"position"?: number,"program_id"?: string,"rest_s"?: number | null,"sets"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "block_items_block_id_program_id_fkey"
      columns: ["block_id","program_id"]
isOneToOne: false
      referencedRelation: "blocks"
      referencedColumns: ["id","program_id"]
    },{
      foreignKeyName: "block_items_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    }
                  ]
                },"blocks": {
                  Row: {
                    "config": NonNullable<Json>,"id": string,"name": string | null,"notes": string | null,"position": number,"program_id": string,"rest_s": number | null,"rounds": number | null,"type": string,"workout_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"id"?: string,"name"?: string | null,"notes"?: string | null,"position"?: number,"program_id": string,"rest_s"?: number | null,"rounds"?: number | null,"type": string,"workout_id": string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"id"?: string,"name"?: string | null,"notes"?: string | null,"position"?: number,"program_id"?: string,"rest_s"?: number | null,"rounds"?: number | null,"type"?: string,"workout_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "blocks_workout_id_program_id_fkey"
      columns: ["workout_id","program_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id","program_id"]
    }
                  ]
                },"body_metrics": {
                  Row: {
                    "athlete_id": string,"created_at": string,"id": string,"kind": string,"measured_on": string,"value": number
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id"?: string,"created_at"?: string,"id"?: string,"kind": string,"measured_on"?: string,"value": number
                  }
                  Update: {
                    "athlete_id"?: string,"created_at"?: string,"id"?: string,"kind"?: string,"measured_on"?: string,"value"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "body_metrics_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"checkins": {
                  Row: {
                    "athlete_id": string,"created_at": string,"day": string,"energy": number | null,"id": string,"note": string | null,"sleep": number | null,"soreness": number | null,"stress": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id"?: string,"created_at"?: string,"day"?: string,"energy"?: number | null,"id"?: string,"note"?: string | null,"sleep"?: number | null,"soreness"?: number | null,"stress"?: number | null
                  }
                  Update: {
                    "athlete_id"?: string,"created_at"?: string,"day"?: string,"energy"?: number | null,"id"?: string,"note"?: string | null,"sleep"?: number | null,"soreness"?: number | null,"stress"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "checkins_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"coach_athletes": {
                  Row: {
                    "athlete_id": string,"coach_id": string,"ended_at": string | null,"id": string,"linked_at": string,"org_id": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id": string,"coach_id": string,"ended_at"?: string | null,"id"?: string,"linked_at"?: string,"org_id": string,"status"?: string
                  }
                  Update: {
                    "athlete_id"?: string,"coach_id"?: string,"ended_at"?: string | null,"id"?: string,"linked_at"?: string,"org_id"?: string,"status"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coach_athletes_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coach_athletes_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "coach_athletes_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"comments": {
                  Row: {
                    "athlete_id": string,"author_id": string,"body": string,"created_at": string,"id": string,"session_id": string,"set_log_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id": string,"author_id"?: string,"body": string,"created_at"?: string,"id"?: string,"session_id": string,"set_log_id"?: string | null
                  }
                  Update: {
                    "athlete_id"?: string,"author_id"?: string,"body"?: string,"created_at"?: string,"id"?: string,"session_id"?: string,"set_log_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "comments_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "comments_session_id_athlete_id_fkey"
      columns: ["session_id","athlete_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id","athlete_id"]
    },{
      foreignKeyName: "comments_set_log_id_fkey"
      columns: ["set_log_id"]
isOneToOne: false
      referencedRelation: "set_logs"
      referencedColumns: ["id"]
    }
                  ]
                },"entreno": {
                  Row: {
                    "data": NonNullable<Json>,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "data": NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Update: {
                    "data"?: NonNullable<Json>,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"exercises": {
                  Row: {
                    "archived": boolean,"category": string,"created_at": string,"created_by": string | null,"equipment": (string)[],"id": string,"instructions": string | null,"metrics": (string)[],"muscles": (string)[],"name": string,"org_id": string | null,"owner_id": string | null,"video_url": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archived"?: boolean,"category"?: string,"created_at"?: string,"created_by"?: string | null,"equipment"?: (string)[],"id"?: string,"instructions"?: string | null,"metrics": (string)[],"muscles"?: (string)[],"name": string,"org_id"?: string | null,"owner_id"?: string | null,"video_url"?: string | null
                  }
                  Update: {
                    "archived"?: boolean,"category"?: string,"created_at"?: string,"created_by"?: string | null,"equipment"?: (string)[],"id"?: string,"instructions"?: string | null,"metrics"?: (string)[],"muscles"?: (string)[],"name"?: string,"org_id"?: string | null,"owner_id"?: string | null,"video_url"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "exercises_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exercises_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "exercises_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"group_members": {
                  Row: {
                    "athlete_id": string,"group_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id": string,"group_id": string
                  }
                  Update: {
                    "athlete_id"?: string,"group_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "group_members_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "group_members_group_id_fkey"
      columns: ["group_id"]
isOneToOne: false
      referencedRelation: "groups"
      referencedColumns: ["id"]
    }
                  ]
                },"groups": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"org_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"org_id": string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"org_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "groups_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"invites": {
                  Row: {
                    "coach_id": string,"code": string,"created_at": string,"expires_at": string,"id": string,"max_uses": number,"org_id": string,"uses": number
                  }
                  ComputedFields: never
                  Insert: {
                    "coach_id": string,"code"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"max_uses"?: number,"org_id": string,"uses"?: number
                  }
                  Update: {
                    "coach_id"?: string,"code"?: string,"created_at"?: string,"expires_at"?: string,"id"?: string,"max_uses"?: number,"org_id"?: string,"uses"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "invites_coach_id_fkey"
      columns: ["coach_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invites_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    }
                  ]
                },"org_members": {
                  Row: {
                    "created_at": string,"org_id": string,"role": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"org_id": string,"role": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"org_id"?: string,"role"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "org_members_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "org_members_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizations": {
                  Row: {
                    "brand": NonNullable<Json>,"created_at": string,"id": string,"name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "brand"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"name": string
                  }
                  Update: {
                    "brand"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_path": string | null,"birthdate": string | null,"created_at": string,"full_name": string | null,"height_cm": number | null,"id": string,"sex": string | null,"sport": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_path"?: string | null,"birthdate"?: string | null,"created_at"?: string,"full_name"?: string | null,"height_cm"?: number | null,"id": string,"sex"?: string | null,"sport"?: string | null
                  }
                  Update: {
                    "avatar_path"?: string | null,"birthdate"?: string | null,"created_at"?: string,"full_name"?: string | null,"height_cm"?: number | null,"id"?: string,"sex"?: string | null,"sport"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"programs": {
                  Row: {
                    "athlete_id": string | null,"created_at": string,"created_by": string | null,"description": string | null,"id": string,"name": string,"org_id": string | null,"source_id": string | null,"sport": string | null,"start_date": string | null,"status": string,"updated_at": string,"weeks": number
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"name": string,"org_id"?: string | null,"source_id"?: string | null,"sport"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string,"weeks"?: number
                  }
                  Update: {
                    "athlete_id"?: string | null,"created_at"?: string,"created_by"?: string | null,"description"?: string | null,"id"?: string,"name"?: string,"org_id"?: string | null,"source_id"?: string | null,"sport"?: string | null,"start_date"?: string | null,"status"?: string,"updated_at"?: string,"weeks"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "programs_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "programs_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "programs_org_id_fkey"
      columns: ["org_id"]
isOneToOne: false
      referencedRelation: "organizations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "programs_source_id_fkey"
      columns: ["source_id"]
isOneToOne: false
      referencedRelation: "programs"
      referencedColumns: ["id"]
    }
                  ]
                },"sessions": {
                  Row: {
                    "athlete_id": string,"created_at": string,"duration_s": number | null,"external_id": string | null,"finished_at": string | null,"id": string,"name": string,"notes": string | null,"program_id": string | null,"rpe": number | null,"scheduled_for": string | null,"source": string,"started_at": string | null,"status": string,"updated_at": string,"workout_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id"?: string,"created_at"?: string,"duration_s"?: number | null,"external_id"?: string | null,"finished_at"?: string | null,"id"?: string,"name": string,"notes"?: string | null,"program_id"?: string | null,"rpe"?: number | null,"scheduled_for"?: string | null,"source"?: string,"started_at"?: string | null,"status"?: string,"updated_at"?: string,"workout_id"?: string | null
                  }
                  Update: {
                    "athlete_id"?: string,"created_at"?: string,"duration_s"?: number | null,"external_id"?: string | null,"finished_at"?: string | null,"id"?: string,"name"?: string,"notes"?: string | null,"program_id"?: string | null,"rpe"?: number | null,"scheduled_for"?: string | null,"source"?: string,"started_at"?: string | null,"status"?: string,"updated_at"?: string,"workout_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "sessions_athlete_id_fkey"
      columns: ["athlete_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessions_program_id_fkey"
      columns: ["program_id"]
isOneToOne: false
      referencedRelation: "programs"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sessions_workout_id_fkey"
      columns: ["workout_id"]
isOneToOne: false
      referencedRelation: "workouts"
      referencedColumns: ["id"]
    }
                  ]
                },"set_logs": {
                  Row: {
                    "athlete_id": string,"block_item_id": string | null,"calories": number | null,"completed_at": string | null,"created_at": string,"distance_m": number | null,"duration_s": number | null,"exercise_id": string,"extra": NonNullable<Json>,"heart_rate_avg": number | null,"height_cm": number | null,"id": string,"kind": string,"load_kg": number | null,"reps": number | null,"rir": number | null,"rounds": number | null,"rpe": number | null,"session_id": string,"set_no": number,"side": string | null,"speed_ms": number | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "athlete_id"?: string,"block_item_id"?: string | null,"calories"?: number | null,"completed_at"?: string | null,"created_at"?: string,"distance_m"?: number | null,"duration_s"?: number | null,"exercise_id": string,"extra"?: NonNullable<Json>,"heart_rate_avg"?: number | null,"height_cm"?: number | null,"id"?: string,"kind"?: string,"load_kg"?: number | null,"reps"?: number | null,"rir"?: number | null,"rounds"?: number | null,"rpe"?: number | null,"session_id": string,"set_no": number,"side"?: string | null,"speed_ms"?: number | null,"updated_at"?: string
                  }
                  Update: {
                    "athlete_id"?: string,"block_item_id"?: string | null,"calories"?: number | null,"completed_at"?: string | null,"created_at"?: string,"distance_m"?: number | null,"duration_s"?: number | null,"exercise_id"?: string,"extra"?: NonNullable<Json>,"heart_rate_avg"?: number | null,"height_cm"?: number | null,"id"?: string,"kind"?: string,"load_kg"?: number | null,"reps"?: number | null,"rir"?: number | null,"rounds"?: number | null,"rpe"?: number | null,"session_id"?: string,"set_no"?: number,"side"?: string | null,"speed_ms"?: number | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "set_logs_block_item_id_fkey"
      columns: ["block_item_id"]
isOneToOne: false
      referencedRelation: "block_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "set_logs_exercise_id_fkey"
      columns: ["exercise_id"]
isOneToOne: false
      referencedRelation: "exercises"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "set_logs_session_id_athlete_id_fkey"
      columns: ["session_id","athlete_id"]
isOneToOne: false
      referencedRelation: "sessions"
      referencedColumns: ["id","athlete_id"]
    }
                  ]
                },"workouts": {
                  Row: {
                    "day": number,"id": string,"name": string,"notes": string | null,"position": number,"program_id": string,"week": number
                  }
                  ComputedFields: never
                  Insert: {
                    "day"?: number,"id"?: string,"name": string,"notes"?: string | null,"position"?: number,"program_id": string,"week"?: number
                  }
                  Update: {
                    "day"?: number,"id"?: string,"name"?: string,"notes"?: string | null,"position"?: number,"program_id"?: string,"week"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "workouts_program_id_fkey"
      columns: ["program_id"]
isOneToOne: false
      referencedRelation: "programs"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "accept_invite":
{ Args: { "p_code": string }; Returns: string
                           },
"assign_program":
{ Args: { "p_athlete": string,"p_source": string,"p_start": string }; Returns: string
                           },
"copy_week":
{ Args: { "p_from": number,"p_program": string,"p_to": number }; Returns: number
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
