import Link from 'next/link';
import { Card, CardContent, CardFooter, CardHeader } from '@portfolio/ui/components/card';

export default function PullRequestTable() {
  return (
    <Card className="overflow-hidden border-border bg-card">
      <CardHeader>
        <h2 className="text-sm font-semibold text-foreground">Pull requests</h2>
        <p className="mt-1 text-[10px] text-muted-foreground">Live pull request data is not available from the current gateway API.</p>
      </CardHeader>
      <CardContent className="border-y border-border px-6 py-14 text-center">
        <p className="text-sm font-medium text-foreground">No pull request list to show</p>
        <p className="mx-auto mt-2 max-w-lg text-xs leading-5 text-muted-foreground">
          The gateway can receive webhook events and trigger reviews, but it does not yet expose an endpoint to list pull requests. No sample entries are shown here.
        </p>
        <Link href="/install" className="mt-5 inline-flex rounded-md border border-border bg-muted px-3 py-2 text-xs font-medium text-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Check repository connection
        </Link>
      </CardContent>
      <CardFooter className="justify-between border-t border-border text-[9px] text-muted-foreground">
        <span>Pull request records will appear here when the gateway provides a listing API.</span>
        <Link href="/reviews" className="text-indigo-300 hover:text-indigo-200">Review queue →</Link>
      </CardFooter>
    </Card>
  );
}
