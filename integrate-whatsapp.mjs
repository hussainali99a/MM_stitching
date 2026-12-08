import fs from 'node:fs'

const file = 'src/pages/Orders.tsx'
const original = fs.readFileSync(file, 'utf8')
let source = original.replace(/\r\n/g, '\n')

function replace(before, after) {
  if (!source.includes(before)) {
    throw new Error('Source mismatch: ' + before)
  }

  source = source.replace(before, after)
}

source =
  "import { createWhatsAppReceipt, createWhatsAppUrl } from '../utils/whatsapp'\n"
  + source

replace(
  "const [preview, setPreview] = useState('')",
  `const [preview, setPreview] = useState('')
  const [whatsappOrderId, setWhatsappOrderId] = useState('')`
)

replace(
  '  const paymentOrder = orders.find',
  `  const whatsappOrder = orders.find(
    order => order.id === whatsappOrderId
  )

  const whatsappCustomer = whatsappOrder
    ? customersById.get(whatsappOrder.customerId)
    : undefined

  const whatsappMessage = whatsappOrder && whatsappCustomer
    ? createWhatsAppReceipt(whatsappOrder, whatsappCustomer)
    : ''

  const whatsappUrl = whatsappCustomer
    ? createWhatsAppUrl(
        whatsappCustomer.mobile,
        whatsappMessage
      )
    : null

  const paymentOrder = orders.find`
)

const oldButton = '<button className="icon-button" title="WhatsApp preview" onClick={() => setPreview(`Assalam-o-Alaikum ${customer?.firstName}, your order ${order.slipNumber} is ${order.status.toLowerCase()}. Delivery date: ${formatDate(order.deliveryDate)}. Thank you — M.M Stitching.`)}><MessageCircle size={16} /></button>'

const newButton = `<button
  className="icon-button"
  title="Send receipt via WhatsApp"
  aria-label="Send receipt via WhatsApp"
  onClick={() => setWhatsappOrderId(order.id)}
>
  <MessageCircle size={16} />
</button>`

replace(oldButton, newButton)

replace(
  '<h3>Order / WhatsApp Preview</h3>',
  '<h3>Order Details</h3>'
)

replace(
  '      {paymentOrder &&',
  `      {whatsappOrder && (
        <div
          className="modal-backdrop"
          onClick={() => setWhatsappOrderId('')}
        >
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="whatsapp-title"
            onClick={event => event.stopPropagation()}
          >
            <div className="modal-header">
              <h3 id="whatsapp-title">
                Send Receipt via WhatsApp
              </h3>
              <button
                className="icon-button"
                aria-label="Close WhatsApp receipt"
                onClick={() => setWhatsappOrderId('')}
              >
                <X size={18} />
              </button>
            </div>

            <p>
              <strong>Customer:</strong>{' '}
              {whatsappCustomer?.firstName}{' '}
              {whatsappCustomer?.surname}
            </p>

            <p>
              <strong>Mobile:</strong>{' '}
              {whatsappCustomer?.mobile || 'Not available'}
            </p>

            {!whatsappUrl && (
              <div className="alert error" role="alert">
                A valid Indian mobile number is required.
                Update the customer's mobile number before
                sending this receipt.
              </div>
            )}

            <pre style={{
              whiteSpace: 'pre-wrap',
              overflowWrap: 'anywhere',
              background: '#e7f5df',
              color: '#16351e',
              borderRadius: 12,
              padding: 16,
              lineHeight: 1.5,
              maxHeight: '50vh',
              overflowY: 'auto',
            }}>
              {whatsappMessage}
            </pre>

            <div className="modal-actions">
              <button
                className="secondary"
                onClick={() => setWhatsappOrderId('')}
              >
                Close
              </button>

              <button
                className="primary"
                disabled={!whatsappUrl}
                style={{
                  background: '#128c4a',
                  color: '#ffffff',
                }}
                onClick={() => {
                  if (whatsappUrl) {
                    window.open(
                      whatsappUrl,
                      '_blank',
                      'noopener,noreferrer'
                    )
                  }
                }}
              >
                <MessageCircle size={18} />
                Send via WhatsApp
              </button>
            </div>
          </div>
        </div>
      )}
      {paymentOrder &&`
)

const backup = 'backups/whatsapp-integration-' + Date.now()

fs.mkdirSync(backup, { recursive: true })
fs.writeFileSync(backup + '/Orders.tsx', original)
fs.writeFileSync('whatsapp-backup.txt', backup)
fs.writeFileSync(file, source)

console.log('WHATSAPP RECEIPT INTEGRATED')
