interface OpeningPost {
  id?: string;
  text: string;
  authorName?: string;
  jobDescription?: string;
  likes?: number;
  comments?: Array<{ text: string; createdAt?: string }>;
  newComment?: string;
  isLiked?: boolean;
  isLiking?: boolean;
  showCommentBox?: boolean;
  isEditing?: boolean;
  editText?: string;
}

import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { OpeningPostService } from './opening-post.service';

@Component({
  selector: 'app-opening-post',
  templateUrl: './opening-post.component.html',
  styleUrls: ['./opening-post.component.css']
})
export class OpeningPostComponent implements OnInit {
  openingText = '';
  jobDescriptionName = '';
  jobDescriptionFile?: File;
  posts: OpeningPost[] = [];
  isPosting = false;

  constructor(private openingService: OpeningPostService, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadOpenings();
  }

  loadOpenings() {
    this.openingService.getOpenings().subscribe({
      next: (res: any) => {
        // backend returns array of openings
        this.posts = res.map((post: any) => this.prepareOpening(post));
        console.log('Loaded openings:', this.posts);
      },
      error: (err) => console.error('Failed to load openings', err)
    });
  }

  onPostOpening() {
    if (this.openingText.trim() || this.jobDescriptionFile) {
      this.isPosting = true;
      console.log('Posting opening...', this.openingText, this.jobDescriptionFile);
      const formData = new FormData();
      formData.append('text', this.openingText);
      formData.append('authorName', this.getCurrentUserName());
      if (this.jobDescriptionFile) {
        formData.append('jobDescription', this.jobDescriptionFile);
      }
      this.openingService.createOpening(formData).subscribe({
        next: (res: any) => {
          this.isPosting = false;
          if (res && res.opening) {
            this.posts.unshift(this.prepareOpening({
              ...res.opening,
              authorName: res.opening.authorName || this.getCurrentUserName()
            }));
          }
          this.openingText = '';
          this.jobDescriptionName = '';
          this.jobDescriptionFile = undefined;
        },
        error: (err) => {
          this.isPosting = false;
          console.error('Failed to create opening', err);
          // fallback: add locally so user sees the post
          const fallback: OpeningPost = {
            id: String(Date.now()),
            text: this.openingText,
            authorName: this.getCurrentUserName(),
            jobDescription: this.jobDescriptionName || undefined,
            comments: [],
            newComment: '',
            isEditing: false,
            editText: ''
          };
          this.posts.unshift(fallback);
          this.openingText = '';
          this.jobDescriptionName = '';
          this.jobDescriptionFile = undefined;
        }
      });
    }
  }

  onJobDescriptionChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.jobDescriptionFile = input.files[0];
      this.jobDescriptionName = input.files[0].name;
    }
  }

  addComment(post: OpeningPost) {
    if (post.newComment?.trim()) {
      if (post.id) {
        this.openingService.addComment(post.id, post.newComment.trim()).subscribe({
          next: (res: any) => {
            post.comments = res.data.comments || [];
            post.newComment = '';
          },
          error: (err) => {
            console.error('Failed to add comment', err);
            // Fallback: add locally
            post.comments = post.comments || [];
            post.comments.push({ text: post.newComment!.trim() });
            post.newComment = '';
          }
        });
      } else {
        post.comments = post.comments || [];
        post.comments.push({ text: post.newComment.trim() });
        post.newComment = '';
      }
    }
  }

  likeOpening(post: OpeningPost) {
    console.log('likeOpening called with post:', post);
    if (post.id && !post.isLiking) {
      console.log('Sending like request for post id:', post.id);
      const previousLikes = post.likes || 0;
      const previousLiked = Boolean(post.isLiked);

      post.isLiked = !previousLiked;
      post.isLiking = true;
      post.likes = previousLiked ? Math.max(previousLikes - 1, 0) : previousLikes + 1;
      this.cdr.detectChanges();

      const request = previousLiked
        ? this.openingService.unlikeOpening(post.id)
        : this.openingService.likeOpening(post.id);
      const action = previousLiked ? 'unlike' : 'like';
      
      request.subscribe({
        next: (res: any) => {
          console.log('Like response received:', res);
          if (res.data && res.data.likes !== undefined) {
            post.likes = res.data.likes;
            console.log('Updated likes to:', post.likes);
          }
          post.isLiking = false;
          if (post.isLiked) {
            this.saveLikedOpening(post.id!);
          } else {
            this.removeLikedOpening(post.id!);
          }
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error(`Failed to ${action} opening`, err);
          post.isLiked = previousLiked;
          post.isLiking = false;
          post.likes = previousLikes;
          this.cdr.detectChanges();
        }
      });
    } else {
      console.log('Like blocked - post.id:', post.id, 'isLiked:', post.isLiked);
    }
  }

  shareOpening(post: OpeningPost) {
    const shareText = `${post.text}`;
    if (navigator.share) {
      navigator.share({
        title: 'Job Opening',
        text: shareText
      }).catch((err) => console.error('Share failed:', err));
    } else {
      // Fallback: copy to clipboard
      const url = window.location.href;
      const shareUrl = `${url}?opening=${post.id}`;
      navigator.clipboard.writeText(shareUrl).then(() => {
        alert('Opening link copied to clipboard!');
      });
    }
  }

  getCommentText(comment: { text: string } ): string {
    return comment.text;
  }

  deletePost(post: OpeningPost) {
    const previousPosts = this.posts;
    this.posts = this.posts.filter(p => p !== post && p.id !== post.id);

    if (!post.id) return;

    this.openingService.deleteOpening(post.id).subscribe({
      next: () => {},
      error: (err) => {
        console.error('Delete failed', err);
        if (err.status !== 404) {
          this.posts = previousPosts;
        }
      }
    });
  }

  editPost(post: OpeningPost) {
    post.isEditing = true;
    post.editText = post.text;
  }

  saveEdit(post: OpeningPost) {
    if (post.editText && post.editText.trim()) {
      if (post.id) {
        this.openingService.updateOpening(post.id, post.editText.trim()).subscribe({
          next: (res: any) => {
            post.text = post.editText!.trim();
            post.isEditing = false;
            post.editText = '';
            console.log('Opening updated successfully');
          },
          error: (err) => {
            console.error('Failed to update opening', err);
            alert('Failed to update opening');
          }
        });
      }
    }
  }

  cancelEdit(post: OpeningPost) {
    post.isEditing = false;
    post.editText = '';
  }

  private prepareOpening(post: any): OpeningPost {
    const id = post._id || post.id;

    return {
      ...post,
      id,
      authorName: post.authorName?.trim() || 'Unknown User',
      comments: post.comments || [],
      newComment: '',
      likes: post.likes || 0,
      isLiked: id ? this.hasLikedOpening(id) : false,
      isLiking: false,
      isEditing: false,
      editText: ''
    };
  }

  private hasLikedOpening(openingId: string): boolean {
    return this.getLikedOpenings().includes(openingId);
  }

  private saveLikedOpening(openingId: string): void {
    const likedOpenings = this.getLikedOpenings();

    if (!likedOpenings.includes(openingId)) {
      localStorage.setItem('likedOpenings', JSON.stringify([...likedOpenings, openingId]));
    }
  }

  private removeLikedOpening(openingId: string): void {
    const likedOpenings = this.getLikedOpenings().filter((likedOpeningId) => likedOpeningId !== openingId);
    localStorage.setItem('likedOpenings', JSON.stringify(likedOpenings));
  }

  private getLikedOpenings(): string[] {
    try {
      const savedLikes = localStorage.getItem('likedOpenings');
      const likedOpenings = savedLikes ? JSON.parse(savedLikes) : [];

      return Array.isArray(likedOpenings) ? likedOpenings : [];
    } catch {
      return [];
    }
  }

  private getCurrentUserName(): string {
    try {
      const savedUser = localStorage.getItem('currentUser');
      const user = savedUser ? JSON.parse(savedUser) : null;
      const name = user?.name?.trim();

      if (name) {
        return name;
      }

      return user?.email?.split('@')[0]?.trim() || 'Unknown User';
    } catch {
      return 'Unknown User';
    }
  }
}
