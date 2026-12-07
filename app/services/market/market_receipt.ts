export type ReceiptItem = {
  sequence: string
  code: string
  description: string
  quantity: string | null
  unit: string | null
  unitPrice: string
  total: string
}

export type ReceiptCheck = {
  label: string
  ok: boolean
  detail: string
}

export type ReceiptPayment = {
  method: string
  amount: string
}

export type MarketReceipt = {
  issuerName: string | null
  issuerAddress: string | null
  issuerDocument: string | null
  accessKey: string | null
  accessKeySource: 'QR' | 'OCR' | null
  number: string | null
  series: string | null
  issuedOn: string | null
  issuedTime: string | null
  protocol: string | null
  itemCount: number | null
  total: string | null
  payable: string | null
  discount: string | null
  payments: ReceiptPayment[]
  items: ReceiptItem[]
  checks: ReceiptCheck[]
  confidence: 'OK' | 'ALERTA'
}

export type ReceiptReadResult = {
  filename: string
  receipt: MarketReceipt | null
  reason: string | null
  rotation: number | null
  mode: 'inteira' | 'recorte' | 'faixas' | null
  rawText: string | null
}
