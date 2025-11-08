import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Plus, BarChart3, Users, LogOut, Loader2, Edit, Trash2 } from "lucide-react";
import { PollWithOptions, formatPollId } from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

export default function AdminDashboard() {
  const { user, logoutMutation } = useAuth();
  const { toast } = useToast();
  const { data: polls, isLoading } = useQuery<PollWithOptions[]>({
    queryKey: ["/api/polls"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (pollId: string) => {
      await apiRequest("DELETE", `/api/polls/${pollId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/polls"] });
      toast({
        title: "Success",
        description: "Poll deleted successfully",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const handleLogout = () => {
    logoutMutation.mutate();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <BarChart3 className="w-6 h-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-2xl font-bold" data-testid="text-app-title">VotePoll</h1>
                <p className="text-sm text-muted-foreground">Admin Dashboard</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-sm text-muted-foreground">
                {user?.username}
              </span>
              <Button
                variant="outline"
                onClick={handleLogout}
                disabled={logoutMutation.isPending}
                data-testid="button-logout"
              >
                <LogOut className="w-4 h-4 mr-2" />
                Logout
              </Button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h2 className="text-3xl font-bold mb-2">Your Polls</h2>
            <p className="text-muted-foreground">
              Create and manage voting polls
            </p>
          </div>
          <Link href="/polls/new">
            <Button size="lg" className="h-12" data-testid="button-create-poll">
              <Plus className="w-5 h-5 mr-2" />
              Create New Poll
            </Button>
          </Link>
        </div>

        {isLoading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
          </div>
        ) : polls && polls.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {polls.map((poll) => (
              <Card key={poll.id} className="hover-elevate" data-testid={`card-poll-${poll.id}`}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <Badge variant="secondary" className="font-mono">
                      #{formatPollId(poll.pollNumber)}
                    </Badge>
                  </div>
                  <CardTitle className="line-clamp-2" data-testid={`text-poll-title-${poll.id}`}>
                    {poll.title}
                  </CardTitle>
                  {poll.description && (
                    <CardDescription className="line-clamp-3">
                      {poll.description}
                    </CardDescription>
                  )}
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Users className="w-4 h-4" />
                    <span>{poll.options.length} options</span>
                  </div>
                </CardContent>
                <CardFooter className="flex-col gap-2">
                  <div className="flex gap-2 w-full">
                    <Link href={`/poll/${poll.pollNumber}`} className="flex-1">
                      <Button variant="outline" className="w-full" data-testid={`button-view-poll-${poll.id}`}>
                        View Poll
                      </Button>
                    </Link>
                    <Link href={`/poll/${poll.pollNumber}/results`} className="flex-1">
                      <Button className="w-full" data-testid={`button-view-results-${poll.id}`}>
                        <BarChart3 className="w-4 h-4 mr-2" />
                        Results
                      </Button>
                    </Link>
                  </div>
                  <div className="flex gap-2 w-full">
                    <Link href={`/edit-poll/${poll.id}`} className="flex-1">
                      <Button variant="secondary" className="w-full" data-testid={`button-edit-poll-${poll.id}`}>
                        <Edit className="w-4 h-4 mr-2" />
                        Edit
                      </Button>
                    </Link>
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button 
                          variant="destructive" 
                          className="flex-1" 
                          data-testid={`button-delete-poll-${poll.id}`}
                        >
                          <Trash2 className="w-4 h-4 mr-2" />
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete Poll?</AlertDialogTitle>
                          <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the poll
                            "{poll.title}" and all its votes.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => deleteMutation.mutate(poll.id)}
                            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                          >
                            Delete
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  </div>
                </CardFooter>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="border-dashed">
            <CardContent className="flex flex-col items-center justify-center py-16">
              <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mb-4">
                <BarChart3 className="w-10 h-10 text-muted-foreground" />
              </div>
              <h3 className="text-xl font-semibold mb-2">No polls yet</h3>
              <p className="text-muted-foreground mb-6 text-center max-w-sm">
                Create your first poll to start collecting votes from your audience
              </p>
              <Link href="/polls/new">
                <Button data-testid="button-create-first-poll">
                  <Plus className="w-4 h-4 mr-2" />
                  Create Your First Poll
                </Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
