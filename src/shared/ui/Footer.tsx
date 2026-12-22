import { Logo } from './Logo'
import { StorageNotice, StorageSettingsButton } from './StoragePreferences'

export function Footer() {
  return <>
    <footer className="px-5 py-8 md:px-12 md:py-10">
      <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-x-4">
        <Logo size={28} />
        <StorageSettingsButton />
        <p className="font-nav uppercase tracking-widest text-[10px] text-caption">
          powered by PHL·ART © {new Date().getFullYear()}
        </p>
      </div>
    </footer>
    <StorageNotice />
  </>
}
