import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation, useRoute } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowLeft, Plus, X, Upload, Loader2, Trash2 } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { PollWithOptions } from "@shared/schema";

interface PollOptionInput {
  id: string;
  text: string;
  imageUrl: string;
  imageFile?: File | null;
}

export default function EditPoll() {
  const { user } = useAuth();
  const [, params] = useRoute("/edit-poll/:id");
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [options, setOptions] = useState<PollOptionInput[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const pollId = params?.id;

  const { data: poll, isLoading } = useQuery<PollWithOptions>({
    queryKey: ["/api/polls", pollId],
    enabled: !!pollId,
  });

  useEffect(() => {
    if (poll) {
      setTitle(poll.title);
      setDescription(poll.description || "");
      setOptions(
        poll.options.map((opt) => ({
          id: opt.id,
          text: opt.text,
          imageUrl: opt.imageUrl || "",
          imageFile: null,
        }))
      );
    }
  }, [poll]);

  const addOption = () => {
    setOptions([
      ...options,
      { id: Date.now().toString(), text: "", imageUrl: "", imageFile: null },
    ]);
  };

  const removeOption = (id: string) => {
    if (options.length > 2) {
      setOptions(options.filter((opt) => opt.id !== id));
    }
  };

  const updateOption = (id: string, field: keyof PollOptionInput, value: string | File) => {
    setOptions(
      options.map((opt) => (opt.id === id ? { ...opt, [field]: value } : opt))
    );
  };

  const handleFileSelect = (id: string, file: File | null) => {
    setOptions(
      options.map((opt) => (opt.id === id ? { ...opt, imageFile: file, imageUrl: file ? URL.createObjectURL(file) : "" } : opt))
    );
  };

  const removeImage = (id: string) => {
    setOptions(
      options.map((opt) => (opt.id === id ? { ...opt, imageFile: null, imageUrl: "" } : opt))
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!title.trim()) {
      toast({
        title: "Error",
        description: "Please enter a poll title",
        variant: "destructive",
      });
      return;
    }

    const validOptions = options.filter((opt) => opt.text.trim());
    if (validOptions.length < 2) {
      toast({
        title: "Error",
        description: "Please add at least 2 options",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);

    try {
      // Upload images first
      const optionsWithImages = await Promise.all(
        validOptions.map(async (opt, index) => {
          let imageUrl = opt.imageUrl;
          
          // If there's a file to upload
          if (opt.imageFile) {
            const formData = new FormData();
            formData.append("image", opt.imageFile);
            
            const uploadRes = await fetch("/api/upload", {
              method: "POST",
              body: formData,
              credentials: "include",
            });
            
            if (!uploadRes.ok) {
              throw new Error("Failed to upload image");
            }
            
            const uploadData = await uploadRes.json();
            imageUrl = uploadData.url;
          }

          return {
            text: opt.text.trim(),
            imageUrl: imageUrl || null,
            orderIndex: index,
          };
        })
      );

      const response = await apiRequest("PUT", `/api/polls/${pollId}`, {
        title: title.trim(),
        description: description.trim() || null,
        options: optionsWithImages,
      });

      queryClient.invalidateQueries({ queryKey: ["/api/polls"] });
      queryClient.invalidateQueries({ queryKey: ["/api/polls", pollId] });
      
      toast({
        title: "Success",
        description: "Poll updated successfully!",
      });
      
      setLocation("/");
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update poll",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!poll) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen p-4">
        <h1 className="text-2xl font-bold mb-2">Poll not found</h1>
        <p className="text-muted-foreground">This poll does not exist or has been removed</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <Link href="/">
            <Button variant="ghost" data-testid="button-back">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Button>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-2" data-testid="text-page-title">Edit Poll</h1>
          <p className="text-muted-foreground text-lg">
            Update your voting poll options and images
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-8">
          <Card>
            <CardHeader>
              <CardTitle>Poll Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-base font-medium">
                  Poll Title *
                </Label>
                <Input
                  id="title"
                  placeholder="e.g., Vote for your favorite candidate"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  className="h-12 text-lg"
                  data-testid="input-poll-title"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="description" className="text-base font-medium">
                  Description (optional)
                </Label>
                <Textarea
                  id="description"
                  placeholder="Add more details about this poll..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={3}
                  className="resize-none text-base"
                  data-testid="input-poll-description"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Voting Options</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {options.map((option, index) => (
                <div
                  key={option.id}
                  className="p-6 border rounded-lg space-y-4 bg-card"
                  data-testid={`option-${index}`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-lg">Option {index + 1}</h3>
                    {options.length > 2 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removeOption(option.id)}
                        data-testid={`button-remove-option-${index}`}
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`option-text-${option.id}`}>
                      Option Text *
                    </Label>
                    <Input
                      id={`option-text-${option.id}`}
                      placeholder="Enter option name"
                      value={option.text}
                      onChange={(e) => updateOption(option.id, "text", e.target.value)}
                      required
                      className="h-12"
                      data-testid={`input-option-text-${index}`}
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor={`option-image-${option.id}`}>
                      Image (optional)
                    </Label>
                    {!option.imageUrl ? (
                      <div className="flex gap-2">
                        <label
                          htmlFor={`file-${option.id}`}
                          className="flex-1 h-12 px-4 py-2 border rounded-md flex items-center justify-center gap-2 cursor-pointer hover-elevate"
                          data-testid={`button-upload-image-${index}`}
                        >
                          <Upload className="w-4 h-4" />
                          <span>Upload Image</span>
                        </label>
                        <input
                          id={`file-${option.id}`}
                          type="file"
                          accept="image/png,image/jpeg,image/jpg,image/webp,image/gif"
                          className="hidden"
                          onChange={(e) => {
                            const file = e.target.files?.[0] || null;
                            handleFileSelect(option.id, file);
                          }}
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="relative rounded-lg overflow-hidden aspect-video bg-muted border">
                          <img
                            src={option.imageUrl}
                            alt={option.text || `Option ${index + 1}`}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                          <Button
                            type="button"
                            variant="destructive"
                            size="icon"
                            className="absolute top-2 right-2"
                            onClick={() => removeImage(option.id)}
                            data-testid={`button-remove-image-${index}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {option.imageFile ? option.imageFile.name : "Image attached"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              ))}

              <Button
                type="button"
                variant="outline"
                onClick={addOption}
                className="w-full h-12"
                data-testid="button-add-option"
              >
                <Plus className="w-4 h-4 mr-2" />
                Add Another Option
              </Button>
            </CardContent>
          </Card>

          <div className="flex gap-4">
            <Link href="/" className="flex-1">
              <Button type="button" variant="outline" className="w-full h-12" data-testid="button-cancel">
                Cancel
              </Button>
            </Link>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="flex-1 h-12 text-base font-medium"
              data-testid="button-update"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating Poll...
                </>
              ) : (
                "Update Poll"
              )}
            </Button>
          </div>
        </form>
      </main>
    </div>
  );
}
