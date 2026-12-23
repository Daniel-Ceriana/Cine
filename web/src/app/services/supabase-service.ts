import { Injectable,Service } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

// @Injectable({
//   providedIn: 'root'
// })

//Duda-> en este caso service esta de mas?
//inyectable se que no va porque no lo voy a usar
@Service()
//solamente conecta con la base de datos, lo demas lo hago con los otros archivos
export class SupabaseService {

  public client: SupabaseClient;

  constructor() {
    this.client = createClient(
      environment.supabaseUrl,
      environment.supabaseKey,
      // Desde P5b la sesión es la de la API: para Supabase todos son visitantes. Sin esto, una sesión vieja que haya
      // quedado guardada en el navegador se mezclaría con la nueva.
      { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
    );
  }
}