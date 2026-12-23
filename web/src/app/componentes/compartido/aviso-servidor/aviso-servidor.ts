import { Component, inject } from '@angular/core';
import { ServidorService } from '../../../services/servidor-service';

// Barra fija arriba, igual que la de "sin conexión": aparece si la API tarda en contestar y se va sola cuando responde
@Component({
  selector: 'app-aviso-servidor',
  styleUrl: './aviso-servidor.css',
  templateUrl: './aviso-servidor.html',
})
export class AvisoServidor {
  despertando = inject(ServidorService).despertando;
}
