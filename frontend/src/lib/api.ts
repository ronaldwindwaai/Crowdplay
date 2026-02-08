const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

class ApiClient {
  private token: string | null = null;

  setToken(token: string | null) {
    this.token = token;
    if (token) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('crowdplay_token', token);
      }
    } else {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('crowdplay_token');
      }
    }
  }

  getToken(): string | null {
    if (this.token) return this.token;
    if (typeof window !== 'undefined') {
      this.token = localStorage.getItem('crowdplay_token');
    }
    return this.token;
  }

  private async request<T>(
    path: string,
    options: RequestInit = {}
  ): Promise<T> {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error?.message || 'Request failed');
    }

    return data;
  }

  // Auth
  async sendOTP(phoneNumber: string, countryCode: string = '+264') {
    return this.request<{ success: boolean; expiresIn: number }>('/api/auth/send-otp', {
      method: 'POST',
      body: JSON.stringify({ phoneNumber, countryCode }),
    });
  }

  async verifyOTP(phoneNumber: string, otp: string, countryCode: string = '+264') {
    const result = await this.request<{ success: boolean; token: string; user: any; isNewUser: boolean }>(
      '/api/auth/verify-otp',
      { method: 'POST', body: JSON.stringify({ phoneNumber, otp, countryCode }) }
    );
    this.setToken(result.token);
    return result;
  }

  // Users
  async getMe() {
    return this.request<{ success: boolean; user: any }>('/api/users/me');
  }

  async updateMe(data: any) {
    return this.request<{ success: boolean; user: any }>('/api/users/me', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  }

  async getUser(userId: string) {
    return this.request<{ success: boolean; user: any; isFollowing: boolean }>(`/api/users/${userId}`);
  }

  async followUser(userId: string) {
    return this.request('/api/users/' + userId + '/follow', { method: 'POST' });
  }

  async unfollowUser(userId: string) {
    return this.request('/api/users/' + userId + '/follow', { method: 'DELETE' });
  }

  async getHistory(page: number = 1) {
    return this.request<{ success: boolean; predictions: any[]; accuracy: any; hasMore: boolean }>(
      `/api/users/me/history?page=${page}`
    );
  }

  // Predictions
  async getFeed(filter: string = 'trending', page: number = 1, category?: string) {
    let url = `/api/predictions/feed?filter=${filter}&page=${page}`;
    if (category) url += `&category=${category}`;
    return this.request<{ success: boolean; predictions: any[]; hasMore: boolean }>(url);
  }

  async getPrediction(id: string) {
    return this.request<{ success: boolean; prediction: any; userVote: any }>(`/api/predictions/${id}`);
  }

  async createPrediction(data: any) {
    return this.request<{ success: boolean; prediction: any }>('/api/predictions', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  }

  async vote(predictionId: string, optionId: string) {
    return this.request<{ success: boolean; xpEarned: number; voteCounts: any[]; badgesUnlocked: any[] }>(
      `/api/predictions/${predictionId}/vote`,
      { method: 'POST', body: JSON.stringify({ optionId }) }
    );
  }

  async sharePrediction(predictionId: string, platform: string) {
    return this.request(`/api/predictions/${predictionId}/share`, {
      method: 'POST',
      body: JSON.stringify({ platform }),
    });
  }

  async searchPredictions(q: string, page: number = 1) {
    return this.request<{ success: boolean; predictions: any[]; hasMore: boolean }>(
      `/api/predictions/search?q=${encodeURIComponent(q)}&page=${page}`
    );
  }

  // Comments
  async getComments(predictionId: string, sort: string = 'top', page: number = 1) {
    return this.request<{ success: boolean; comments: any[]; hasMore: boolean }>(
      `/api/predictions/${predictionId}/comments?sort=${sort}&page=${page}`
    );
  }

  async createComment(predictionId: string, content: string, parentId?: string) {
    return this.request<{ success: boolean; comment: any }>(
      `/api/predictions/${predictionId}/comments`,
      { method: 'POST', body: JSON.stringify({ content, parentId }) }
    );
  }

  async toggleCommentLike(commentId: string) {
    return this.request<{ success: boolean; liked: boolean; likeCount: number }>(
      `/api/comments/${commentId}/like`,
      { method: 'POST' }
    );
  }

  // Leagues
  async getLeagues(page: number = 1, tier?: string) {
    let url = `/api/leagues?page=${page}`;
    if (tier) url += `&tier=${tier}`;
    return this.request<{ success: boolean; leagues: any[]; hasMore: boolean }>(url);
  }

  async getMyLeagues() {
    return this.request<{ success: boolean; leagues: any[] }>('/api/leagues/my');
  }

  async joinLeague(leagueId: string) {
    return this.request(`/api/leagues/${leagueId}/join`, { method: 'POST' });
  }

  async leaveLeague(leagueId: string) {
    return this.request(`/api/leagues/${leagueId}/leave`, { method: 'DELETE' });
  }

  async getLeagueLeaderboard(leagueId: string, page: number = 1) {
    return this.request<{ success: boolean; rankings: any[]; hasMore: boolean }>(
      `/api/leagues/${leagueId}/leaderboard?page=${page}`
    );
  }

  // Challenges
  async getDailyChallenges() {
    return this.request<{ success: boolean; challenges: any[] }>('/api/challenges/daily');
  }

  // Leaderboard
  async getLeaderboard(page: number = 1) {
    return this.request<{ success: boolean; users: any[] }>(`/api/challenges/leaderboard?page=${page}`);
  }

  // Notifications
  async getNotifications(page: number = 1) {
    return this.request<{ success: boolean; notifications: any[]; unreadCount: number; hasMore: boolean }>(
      `/api/notifications?page=${page}`
    );
  }

  async markNotificationRead(id: string) {
    return this.request(`/api/notifications/${id}/read`, { method: 'PATCH' });
  }

  async markAllNotificationsRead() {
    return this.request('/api/notifications/read-all', { method: 'PATCH' });
  }
}

export const api = new ApiClient();
