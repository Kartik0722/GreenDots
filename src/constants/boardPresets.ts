import { BoardPreset } from '../types/game';

export const BOARD_PRESETS: BoardPreset[] = [
  { id: 'classic', label: 'Classic (6x10)', rows: 10, cols: 6 },
  { id: 'small', label: 'Small (5x7)', rows: 7, cols: 5 },
  { id: 'medium', label: 'Medium (6x9)', rows: 9, cols: 6 },
  { id: 'large', label: 'Large (8x12)', rows: 12, cols: 8 },
  { id: 'huge', label: 'Huge (10x15)', rows: 15, cols: 10 },
  { id: 'square', label: 'Square (8x8)', rows: 8, cols: 8 },
];
