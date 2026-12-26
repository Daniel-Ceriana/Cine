import type { Cupon } from '@picture-house/compartido';

export type { CuponAplicable, TipoCupon } from '@picture-house/compartido';
export type CuponModel = Cupon;

// El tipo no se manda: los que se crean son siempre por edad, y el de primera compra ya existe
export type CuponPayload = Omit<Cupon, 'id' | 'created_at' | 'tipo'>;
