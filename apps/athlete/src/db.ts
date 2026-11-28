import { makeClient } from '@entrenapp/core';

export const db = makeClient(import.meta.env.DEV, 'entreno-atleta');
