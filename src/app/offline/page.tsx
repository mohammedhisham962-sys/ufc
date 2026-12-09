import Link from "next/link";
import { WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Card className="w-full max-w-md text-center">
        <CardHeader className="items-center">
          <div className="mb-2 flex size-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
            <WifiOff className="size-7" />
          </div>
          <CardTitle className="text-xl">You&apos;re currently offline</CardTitle>
          <CardDescription>
            Gym HRMS needs an active internet connection to sync tenant data,
            branch permissions, and live records safely.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center">
          <Button asChild>
            <Link href="/dashboard">
              <RefreshCw className="size-4" />
              Retry Connection
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
