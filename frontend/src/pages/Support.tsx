import {
  Mail,
  Globe,
  MessageCircle,
  Phone,
  BookOpen,
  ExternalLink,
  HeadphonesIcon,
  ChevronDown,
  ChevronUp,
} from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import { useState } from 'react'

const faqs = [
  {
    q: 'How do I add a new patient to the queue?',
    a: 'Go to Queue → click "New Token". Optionally link a patient ID. Set priority (NORMAL/URGENT/EMERGENCY) and submit. The token starts in REGISTERED state.',
  },
  {
    q: 'How do I call the next patient?',
    a: 'In the Queue page, find a token in WAITING state and click "Call Now". This transitions it to CALLED state and updates the display board in real time.',
  },
  {
    q: 'How do I set up a new hospital or department?',
    a: 'Go to Setup → use the Hospitals, Branches, Departments, and Counters tabs to create your organisation structure before issuing tokens.',
  },
  {
    q: 'How does the public display screen work?',
    a: 'Navigate to /display (no login required). It connects via SSE to show live CALLED tokens and the next WAITING patients. Open it on any TV or kiosk screen.',
  },
  {
    q: 'What are the default demo credentials after a fresh deployment?',
    a: 'After running the seed script: Email: admin@demo.com · Password: Admin@123 · Tenant ID: (check Admin page or your DB). Other accounts: receptionist@demo.com, doctor@demo.com, pharmacist@demo.com.',
  },
  {
    q: 'How do I renew the SSL certificate?',
    a: 'Certbot auto-renews via systemd timer (runs every 12 hours). You can manually trigger: certbot renew --force-renewal on the server.',
  },
  {
    q: 'Where are the application logs?',
    a: 'Nginx: /var/log/nginx/queuerx_access.log and queuerx_error.log. API container: docker logs queuerx-api. Structured JSON logs via Pino.',
  },
]

function FaqItem({ q, a }: { q: string; a: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden">
      <button
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-gray-800 hover:bg-gray-50 transition-colors"
        onClick={() => setOpen(!open)}
      >
        <span>{q}</span>
        {open ? <ChevronUp className="h-4 w-4 text-gray-400 flex-shrink-0" /> : <ChevronDown className="h-4 w-4 text-gray-400 flex-shrink-0" />}
      </button>
      {open && (
        <div className="px-4 pb-3 text-sm text-gray-600 border-t border-gray-100 pt-2 bg-gray-50">
          {a}
        </div>
      )}
    </div>
  )
}

export default function Support() {
  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <HeadphonesIcon className="h-6 w-6 text-blue-600" />
          Support
        </h1>
        <p className="text-gray-500 mt-1">Get help, browse FAQs, or contact our team.</p>
      </div>

      {/* Contact cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="p-5 flex flex-col items-center text-center gap-3">
            <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center">
              <Mail className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">Email Support</p>
              <a
                href="mailto:support@mightyscape.com"
                className="text-sm text-blue-600 hover:underline mt-1 block"
              >
                support@mightyscape.com
              </a>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="p-5 flex flex-col items-center text-center gap-3">
            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
              <Globe className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">Website</p>
              <a
                href="https://mightyscape.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-sm text-blue-600 hover:underline mt-1 flex items-center justify-center gap-1"
              >
                mightyscape.com <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="p-5 flex flex-col items-center text-center gap-3">
            <div className="h-10 w-10 rounded-full bg-purple-100 flex items-center justify-center">
              <MessageCircle className="h-5 w-5 text-purple-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-gray-800">WhatsApp</p>
              <p className="text-sm text-gray-500 mt-1">Available on request</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* About MIGHTYSCAPE */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">About MIGHTYSCAPE</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-4">
            <img
              src="https://cdn.mightyscape.in/ms/image/Artboard%201.png"
              alt="MIGHTYSCAPE"
              className="h-12 object-contain"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none' }}
            />
            <div>
              <p className="font-semibold text-gray-800">MIGHTYSCAPE PRIVATE LIMITED</p>
              <p className="text-sm text-gray-500 mt-1">
                A premier software development company based in Kerala, India — specialising in
                IPTV &amp; OTT platform solutions, mobile and web application development,
                digital signage solutions, DRM, CDN, and custom enterprise software.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            {[
              { icon: Globe, label: 'Website', value: 'mightyscape.com', href: 'https://mightyscape.com' },
              { icon: Mail, label: 'Support Email', value: 'support@mightyscape.com', href: 'mailto:support@mightyscape.com' },
              { icon: BookOpen, label: 'Services', value: 'IPTV, OTT, Digital Signage, Custom Software' },
              { icon: Phone, label: 'Location', value: 'Kerala, India' },
            ].map(({ icon: Icon, label, value, href }) => (
              <div key={label} className="flex items-center gap-3 text-sm">
                <Icon className="h-4 w-4 text-gray-400 flex-shrink-0" />
                <div>
                  <span className="text-gray-500">{label}: </span>
                  {href ? (
                    <a href={href} target={href.startsWith('http') ? '_blank' : undefined}
                      rel="noopener noreferrer" className="text-blue-600 hover:underline">
                      {value}
                    </a>
                  ) : (
                    <span className="text-gray-800">{value}</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* FAQ */}
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Frequently Asked Questions</h2>
        <div className="space-y-2">
          {faqs.map((faq) => (
            <FaqItem key={faq.q} q={faq.q} a={faq.a} />
          ))}
        </div>
      </div>

      {/* Footer credit */}
      <div className="border-t border-gray-200 pt-6 text-center">
        <p className="text-xs text-gray-400">
          QueueRx is built and maintained by{' '}
          <a href="https://mightyscape.com" target="_blank" rel="noopener noreferrer"
            className="text-blue-500 hover:underline font-medium">
            MIGHTYSCAPE PRIVATE LIMITED
          </a>
          {' '}· Kerala, India · All rights reserved.
        </p>
      </div>
    </div>
  )
}
