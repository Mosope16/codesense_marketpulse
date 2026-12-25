import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader } from '@portfolio/ui/components/card';

export default function PullRequestTable() {
  return (
    <Card className="overflow-hidden rounded-2xl border-white/[0.1] bg-[#0a0a0a]">
      <CardHeader>
        <h2 className="text-sm font-medium text-white">Pull requests</h2>
        <p className="mt-1 text-xs text-[#9a9a9a]">Live pull request data is not available from the current gateway API.</p>
      </CardHeader>
      <CardContent className="border-y border-white/[0.08] px-6 py-16 text-center">
        <p className="text-sm font-medium text-white">No pull request list to show</p>
        <p className="mx-auto mt-2 max-w-lg text-xs leading-6 text-[#9a9a9a]">
          The gateway can receive webhook events and trigger reviews, but it does not yet expose an endpoint to list pull requests. No sample entries are shown here.
        </p>
        <Link href="/install" className="aw-btn-ghost mt-5 h-9 px-4 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40">
          Check repository connection
        </Link>
      </CardContent>
      <CardFooter className="justify-between border-t border-white/[0.08] bg-[#060606] py-3.5 text-xs text-[#9a9a9a]">
        <span>Pull request records will appear here when the gateway provides a listing API.</span>
        <Link href="/reviews" className="font-medium text-white/80 hover:text-white">Review queue →</Link>
      </CardFooter>
    </Card>
  );
}
