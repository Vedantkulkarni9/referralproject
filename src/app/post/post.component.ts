import { Component, OnInit } from '@angular/core';
import { PostService } from './post.service';

interface Post {
  _id?: string;
  text: string;
  authorName?: string;
  likes: number;
  comments: Array<string | { text: string; createdAt?: string }>;
  newComment?: string;
  resume?: {
    fileName: string;
    originalName: string;
    url: string;
  } | null;
  isEditing?: boolean;
  editText?: string;
  isLiking?: boolean;
  isLiked?: boolean;
}

@Component({
  selector: 'app-post',
  templateUrl: './post.component.html',
  styleUrls: ['./post.component.css']
})
export class PostComponent implements OnInit {
  postText = '';
  resumeName = '';
  resumeFile?: File;
  posts: Post[] = [];
  isPosting = false;

  constructor(private postService: PostService) {}

  ngOnInit(): void {
    this.loadPosts();
  }

  loadPosts(): void {
    this.postService.getPosts().subscribe({
      next: (res: any) => {
        this.posts = (res.data || []).map((post: Post) => this.preparePost(post));
      },
      error: (err) => console.error('Failed to load posts', err)
    });
  }

  onPost() {
    if (!this.postText.trim()) return;

    this.isPosting = true;

    const formData = new FormData();
    formData.append('text', this.postText);
    formData.append('authorName', this.getCurrentUserName());

    if (this.resumeFile) {
      formData.append('resume', this.resumeFile);
    }

    this.postService.createPost(formData).subscribe({
      next: (res: any) => {
        this.posts.unshift(this.preparePost({
          ...res.data,
          authorName: res.data?.authorName || this.getCurrentUserName()
        }));
        this.postText = '';
        this.resumeName = '';
        this.resumeFile = undefined;
        this.isPosting = false;
      },
      error: (err) => {
        console.error('Failed to create post', err);
        this.isPosting = false;
      }
    });
  }

  onResumeChange(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.resumeFile = input.files[0];
      this.resumeName = this.resumeFile.name;
    }
  }

  onLike(post: Post) {
    if (!post._id || post.isLiking) return;

    const previousLikes = post.likes || 0;
    const previousLiked = Boolean(post.isLiked);

    post.isLiked = !previousLiked;
    post.likes = previousLiked ? Math.max(previousLikes - 1, 0) : previousLikes + 1;
    post.isLiking = true;

    const request = previousLiked
      ? this.postService.unlikePost(post._id)
      : this.postService.likePost(post._id);
    const action = previousLiked ? 'unlike' : 'like';

    request.subscribe({
      next: (res: any) => {
        post.likes = typeof res?.data?.likes === 'number' ? res.data.likes : post.likes;
        post.isLiking = false;
        if (post.isLiked) {
          this.saveLikedPost(post._id!);
        } else {
          this.removeLikedPost(post._id!);
        }
      },
      error: (err) => {
        post.likes = previousLikes;
        post.isLiked = previousLiked;
        post.isLiking = false;
        console.error(`Failed to ${action} post`, err);
      }
    });
  }

  onDelete(post: Post) {
    if (!post._id) return;

    const previousPosts = [...this.posts];
    this.posts = this.posts.filter((item) => item._id !== post._id);

    this.postService.deletePost(post._id).subscribe({
      next: () => {
        // deleted successfully
      },
      error: (err) => {
        console.error('Failed to delete post', err);
        this.posts = previousPosts;
      }
    });
  }

  onComment(post: Post) {
    if (!post._id || !post.newComment?.trim()) return;

    this.postService.addComment(post._id, post.newComment).subscribe({
      next: (res: any) => {
        post.comments = res.data.comments || [];
        post.newComment = '';
      },
      error: (err) => console.error('Failed to add comment', err)
    });
  }

  onShare(post: Post) {
    console.log('Shared post:', post.text);
  }

  getCommentText(comment: string | { text: string }): string {
    return typeof comment === 'string' ? comment : comment.text;
  }

  onEdit(post: Post) {
    post.isEditing = true;
    post.editText = post.text;
  }

  saveEdit(post: Post) {
    if (post.editText && post.editText.trim()) {
      if (post._id) {
        this.postService.updatePost(post._id, post.editText.trim()).subscribe({
          next: (res: any) => {
            post.text = post.editText!.trim();
            post.isEditing = false;
            post.editText = '';
            console.log('Post updated successfully');
          },
          error: (err) => {
            console.error('Failed to update post', err);
            alert('Failed to update post');
          }
        });
      }
    }
  }

  cancelEdit(post: Post) {
    post.isEditing = false;
    post.editText = '';
  }

  private preparePost(post: Post): Post {
    return {
      ...post,
      authorName: post.authorName?.trim() || this.getCurrentUserName(),
      likes: post.likes || 0,
      comments: post.comments || [],
      newComment: '',
      isEditing: false,
      editText: '',
      isLiking: false,
      isLiked: post._id ? this.hasLikedPost(post._id) : false
    };
  }

  private hasLikedPost(postId: string): boolean {
    return this.getLikedPosts().includes(postId);
  }

  private saveLikedPost(postId: string): void {
    const likedPosts = this.getLikedPosts();

    if (!likedPosts.includes(postId)) {
      localStorage.setItem('likedPosts', JSON.stringify([...likedPosts, postId]));
    }
  }

  private removeLikedPost(postId: string): void {
    const likedPosts = this.getLikedPosts().filter((likedPostId) => likedPostId !== postId);
    localStorage.setItem('likedPosts', JSON.stringify(likedPosts));
  }

  private getLikedPosts(): string[] {
    try {
      const savedLikes = localStorage.getItem('likedPosts');
      const likedPosts = savedLikes ? JSON.parse(savedLikes) : [];

      return Array.isArray(likedPosts) ? likedPosts : [];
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
