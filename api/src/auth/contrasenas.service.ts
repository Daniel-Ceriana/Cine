import { Injectable } from '@nestjs/common';
import { hash, verify } from 'argon2';
import { randomBytes } from 'node:crypto';

// Argon2id con los valores mínimos que recomienda OWASP: 19 MB de memoria, 2 pasadas, 1 hilo. Es lento y gasta memoria a
// propósito: para el login son unos milisegundos; para quien prueba millones de claves, carísimo.
// Los valores por defecto de la librería usan 64 MB por hash, demasiado para los 512 MB del plan gratis de Render.
const OPCIONES = { memoryCost: 19456, timeCost: 2, parallelism: 1 };

@Injectable()
export class ContrasenasService {
  // Hash de una clave que nadie conoce, para comparar cuando el email no existe (ver verificar)
  private readonly hashSenuelo = this.hashearAlAzar();

  // El resultado ya incluye la sal (al azar, distinta en cada llamada) y los parámetros usados
  hashear(password: string): Promise<string> {
    return hash(password, OPCIONES);
  }

  // Para las cuentas demo: tienen hash porque la columna es obligatoria, pero ninguna contraseña entra
  hashearAlAzar(): Promise<string> {
    return this.hashear(randomBytes(32).toString('base64url'));
  }

  // Sin hash (la cuenta no existe) compara igual, contra el señuelo: si contestara al instante, midiendo el tiempo se
  // podría averiguar qué emails están registrados.
  async verificar(passwordHash: string | undefined, password: string): Promise<boolean> {
    const coincide = await verify(passwordHash ?? (await this.hashSenuelo), password);
    return coincide && passwordHash !== undefined;
  }
}
