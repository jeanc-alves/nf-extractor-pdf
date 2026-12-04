import vine from '@vinejs/vine'

const email = () => vine.string().email().maxLength(254)

/**
 * Login da UI: e-mail + chave de API (a mesma usada no header x-api-token).
 */
export const loginValidator = vine.create({
  email: email(),
  apiKey: vine.string().maxLength(128),
})
