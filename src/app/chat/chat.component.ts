import { AfterViewChecked, Component, ElementRef, HostListener, Input, OnChanges, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { ChatMessage, ChatService, ChatUser } from './chat.service';
import { ChatNotificationService } from './chat-notification.service';
import { ChatRealtimeService } from './chat-realtime.service';

@Component({
  selector: 'app-chat',
  templateUrl: './chat.component.html',
  styleUrls: ['./chat.component.css']
})
export class ChatComponent implements OnInit, OnDestroy, OnChanges, AfterViewChecked {
  @Input() floating = false;
  @Input() active = true;
  @ViewChild('messageList') messageList?: ElementRef<HTMLElement>;
  users: ChatUser[] = [];
  selected?: ChatUser;
  messages: ChatMessage[] = [];
  currentUserId = '';
  search = '';
  draft = '';
  error = '';
  loadingUsers = true;
  loadingMessages = false;
  loadingOlder = false;
  sending = false;
  hasMore = false;
  showEmoji = false;
  readonly emojis = ['\u{1F600}', '\u{1F44B}', '\u{1F44D}', '\u{1F389}', '\u{1F64F}', '\u{2764}\u{FE0F}'];
  private destroyed = new Subject<void>();
  private scrollToEnd = false;
  private conversationVersion = 0;

  constructor(private chat: ChatService, private router: Router,
    public notifications: ChatNotificationService, private route: ActivatedRoute,
    private realtime: ChatRealtimeService) {}

  ngOnInit(): void {
    try { this.currentUserId = String(JSON.parse(localStorage.getItem('currentUser') || 'null')?.id || ''); }
    catch { this.currentUserId = ''; }
    if (!this.currentUserId || !localStorage.getItem('authToken')) {
      this.router.navigate(['/login']);
      return;
    }
    if (!this.floating) this.route.queryParamMap.pipe(takeUntil(this.destroyed)).subscribe(params => {
      const user = this.users.find(item => item.id === params.get('user'));
      if (user) this.select(user);
    });
    this.realtime.events$.pipe(takeUntil(this.destroyed)).subscribe(event => {
      if (event.type === 'auth-error') this.router.navigate(['/login']);
      if (event.type === 'ready' && this.selected) {
        // Re-fetch from the oldest visible message to recover every missed page.
        this.loadMessages(this.selected, !this.messages.length, this.messages[0]?._id);
      }
      if (event.type === 'message' && this.selected &&
          ((event.data.senderId === this.selected.id && event.data.recipientId === this.currentUserId) ||
           (event.data.recipientId === this.selected.id && event.data.senderId === this.currentUserId))) {
        this.applyMessages([event.data]);
      }
    });
    this.loadUsers();
  }

  get filteredUsers(): ChatUser[] {
    return this.users.filter(user => user.name.toLowerCase().includes(this.search.toLowerCase()));
  }

  loadUsers(): void {
    this.loadingUsers = true;
    this.error = '';
    this.chat.users().pipe(takeUntil(this.destroyed)).subscribe({
      next: response => {
        this.users = response.data;
        this.loadingUsers = false;
        if (!this.floating) {
          const user = this.users.find(item => item.id === this.route.snapshot.queryParamMap.get('user'));
          if (user) this.select(user);
        }
      },
      error: error => { this.loadingUsers = false; this.handleError(error); }
    });
  }

  select(user: ChatUser): void {
    if (this.selected?.id === user.id || this.sending) return;
    this.selected = user;
    this.conversationVersion++;
    this.messages = [];
    this.draft = '';
    this.error = '';
    this.hasMore = false;
    this.loadingOlder = false;
    this.loadingMessages = true;
    this.loadMessages(user, true);
  }

  backToPeople(): void {
    if (this.sending) return;
    this.conversationVersion++;
    this.selected = undefined;
    this.messages = [];
    this.draft = '';
    this.showEmoji = false;
    this.error = '';
  }

  onMessageKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      this.send();
    }
  }

  addEmoji(emoji: string): void {
    if (this.draft.length + emoji.length <= 2000) this.draft += emoji;
    this.showEmoji = false;
  }

  private loadMessages(user: ChatUser, initial = false, after?: string): void {
    const version = this.conversationVersion;
    this.chat.messages(user.id, undefined, after).pipe(takeUntil(this.destroyed)).subscribe({
      next: response => {
        if (this.selected?.id !== user.id || version !== this.conversationVersion) return;
        this.applyMessages(response.data);
        if (initial) this.hasMore = response.hasMore;
        this.loadingMessages = false;
        if (initial) this.scrollToEnd = true;
        this.error = '';
        if (after && response.hasMore && response.data.length) {
          this.loadMessages(user, false, response.data[response.data.length - 1]._id);
        }
      },
      error: error => {
        if (this.selected?.id !== user.id || version !== this.conversationVersion) return;
        this.loadingMessages = false;
        this.handleError(error);
      }
    });
  }

  private applyMessages(messages: ChatMessage[]): void {
    const element = this.messageList?.nativeElement;
    const atBottom = !element || element.scrollHeight - element.scrollTop - element.clientHeight < 80;
    const changed = messages.some(message => !this.messages.some(existing => existing._id === message._id));
    this.merge(messages);
    this.markVisibleRead();
    if (changed && atBottom) this.scrollToEnd = true;
  }

  @HostListener('document:visibilitychange')
  markVisibleRead(): void {
    if (!this.selected || !this.active || document.hidden) return;
    const incoming = [...this.messages].reverse().find(message => message.recipientId === this.currentUserId && !message.readAt);
    if (incoming) this.notifications.markRead(this.selected.id, incoming._id);
  }

  ngOnChanges(): void { this.markVisibleRead(); }

  loadOlder(): void {
    if (!this.selected || !this.messages.length || this.loadingOlder) return;
    const userId = this.selected.id;
    const version = this.conversationVersion;
    this.loadingOlder = true;
    this.chat.messages(userId, this.messages[0]._id).pipe(takeUntil(this.destroyed)).subscribe({
      next: response => {
        if (this.selected?.id !== userId || version !== this.conversationVersion) return;
        this.merge(response.data);
        this.hasMore = response.hasMore;
        this.loadingOlder = false;
      },
      error: error => {
        if (this.selected?.id !== userId || version !== this.conversationVersion) return;
        this.loadingOlder = false;
        this.handleError(error);
      }
    });
  }

  send(): void {
    const text = this.draft.trim();
    if (!this.selected || !text || text.length > 2000 || this.sending || this.loadingMessages) return;
    this.sending = true;
    this.error = '';
    this.chat.send(this.selected.id, text).pipe(takeUntil(this.destroyed)).subscribe({
      next: response => {
        this.merge([response.data]);
        this.draft = '';
        this.sending = false;
        this.scrollToEnd = true;
      },
      error: error => { this.sending = false; this.handleError(error); }
    });
  }

  private merge(messages: ChatMessage[]): void {
    const byId = new Map(this.messages.map(message => [message._id, message]));
    messages.forEach(message => byId.set(message._id, message));
    this.messages = Array.from(byId.values()).sort((a, b) => a._id.localeCompare(b._id));
  }

  private handleError(error: any): void {
    this.error = error.error?.error || 'Chat is unavailable. Check that the backend is running.';
    if (error.status === 401) {
      this.router.navigate(['/login']);
    }
  }

  trackMessage(_index: number, message: ChatMessage): string { return message._id; }

  ngAfterViewChecked(): void {
    if (this.scrollToEnd && this.messageList) {
      const element = this.messageList.nativeElement;
      element.scrollTop = element.scrollHeight;
      this.scrollToEnd = false;
    }
  }

  ngOnDestroy(): void {
    this.destroyed.next();
    this.destroyed.complete();
  }
}
