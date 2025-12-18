// src/supabase.js
import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL     = 'https://fkaqcauqvsfomkyqumlh.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZrYXFjYXVxdnNmb21reXF1bWxoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTMxOTk3MjMsImV4cCI6MjA2ODc3NTcyM30.c7SoQInfQ4nVeJFPPM5nVeHTcbANqMvByLmjDwbExGk'

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        redirectTo: 'http://localhost:3000/' // Explicit redirect URL for local dev
    }
})
// add this for a default export:
export default supabase
