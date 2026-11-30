import type { Metadata } from "next"
import { ShareClientView } from "./ShareClientView"

export const metadata: Metadata = {
  title: "Shared Live Journey — Flash",
  description: "Read-only live train tracking snapshot shared via Flash.",
  robots: {
    index: false,
    follow: false,
  },
}

export default async function SharePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  return <ShareClientView token={token} />
}
