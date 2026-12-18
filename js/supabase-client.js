import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://jkywempthwexxqnteskf.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImpreXdlbXB0aHdleHhxbnRlc2tmIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1NDA2NjAsImV4cCI6MjExMzExNjY2MH0.tp00vZ6DEI-RfXf4h7tXazqUgPTR5Axt-19wuys3gt8';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
