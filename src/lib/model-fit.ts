/**
 * What the model in each product's photos is wearing, shown on the product
 * page next to the size picker. Keyed by product slug (the end of the product's
 * web address). To add one, copy a line; to remove one, delete it.
 *
 * `fitted: true` adds "for a fitted look. For a more relaxed fit, size up."
 */
export type ModelFit = { heightFtIn: string; heightCm: number; weightKg: number; size: string; fitted?: boolean }

const FIT_175_92 = { heightFtIn: `5'8"`, heightCm: 175, weightKg: 92 }
const FIT_170_73 = { heightFtIn: `5'6"`, heightCm: 170, weightKg: 73 }

export const MODEL_FITS: Record<string, ModelFit> = {
  // Gym
  'black-gym-vest': { heightFtIn: `5'9"`, heightCm: 175, weightKg: 92, size: 'XL', fitted: true },
  'white-gym-vest': { ...FIT_170_73, size: 'M', fitted: true },
  'black-gym-shorts': { ...FIT_175_92, size: 'XL' },

  // Collarless shirts
  'black-collarless-shirt': { ...FIT_175_92, size: '2XL', fitted: true },
  'white-collarless-shirt': { ...FIT_170_73, size: 'M', fitted: true },
  'green-collarless-shirt': { ...FIT_175_92, size: '2XL' },
  'burnt-orange-collarless-shirt': { heightFtIn: `5'8"`, heightCm: 175, weightKg: 95, size: '2XL' },

  // Round neck T-shirts
  'black-round-neck-t-shirt': { ...FIT_175_92, size: 'XL' },
  'grey-round-neck-t-shirt': { ...FIT_175_92, size: 'XL' },
  'navy-blue-round-neck-t-shirt': { heightFtIn: `5'6"`, heightCm: 170, weightKg: 88, size: 'L' },
  'white-round-neck-t-shirt': { ...FIT_175_92, size: '2XL' },

  // Oversized T-shirts
  'black-oversized-t-shirt': { ...FIT_175_92, size: 'XL' },
  'white-oversized-t-shirt': { ...FIT_170_73, size: 'M' },

  // Trousers
  'grey-belted-trousers': { ...FIT_175_92, size: '34, 30', fitted: true },
  'black-side-adjuster-trousers': { ...FIT_175_92, size: '34, 30', fitted: true },
}

export function getModelFit(slug: string): ModelFit | null {
  return MODEL_FITS[slug] ?? null
}

/** "Our model is 5'8" (175 cm) and 92 kg, wearing size XL for a fitted look. For a more relaxed fit, size up." */
export function modelFitSentence(fit: ModelFit): string {
  const base = `Our model is ${fit.heightFtIn} (${fit.heightCm} cm) and ${fit.weightKg} kg, wearing size ${fit.size}`
  return fit.fitted ? `${base} for a fitted look. For a more relaxed fit, size up.` : `${base}.`
}
