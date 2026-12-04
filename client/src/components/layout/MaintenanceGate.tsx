import { Wrench } from 'lucide-react'
import { usePublicCms } from '@/hooks/usePublicCms'

export function MaintenanceGate({ children }: { children: React.ReactNode }) {
  const { cms } = usePublicCms()
  const settings = cms?.settings

  if (settings?.maintenanceMode) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFF9F2] px-4 text-center">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F5D77C] bg-white text-[#A87800]">
          <Wrench className="h-7 w-7" />
        </div>
        <h1 className="mt-6 text-3xl font-black tracking-tight text-[#171936]">{settings.siteName || 'LexQuora'}</h1>
        <p className="mt-3 max-w-md text-sm leading-7 text-[#6E6A7D]">
          {settings.maintenanceMessage || 'We are making a few updates and will be back shortly.'}
        </p>
        {settings.supportEmail && (
          <a href={`mailto:${settings.supportEmail}`} className="mt-6 text-sm font-bold text-[#A87800] hover:underline">
            {settings.supportEmail}
          </a>
        )}
      </div>
    )
  }

  return <>{children}</>
}
