import type { Combo } from '@picture-house/compartido';

// Los tipos del candy son los mismos que usa la API (carpeta compartido/)
export type { ComboItem as ComboItemModel } from '@picture-house/compartido';
export type ComboConItems = Combo;

// Lo que se manda al crear o modificar. Los productos van en el mismo pedido; el orden lo pone la API y se cambia aparte.
export type ComboPayload = Omit<Combo, 'id' | 'created_at' | 'orden' | 'combo_items'> & {
  items: { producto_id: string; cantidad: number }[];
};
