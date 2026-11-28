import { PostViewDto } from '../../../modules/posts/dto/post.view-dto';
import { PostEntity } from './domain/post.schema';

export const mapPostToView = (post: PostEntity, _userId?: string): PostViewDto => ({
  id: post._id,
  title: post.title,
  shortDescription: post.shortDescription,
  content: post.content,
  blogId: post.blogId,
  blogName: post.blogName,
  createdAt: post.createdAt,
  extendedLikesInfo: {
    likesCount: 0,
    dislikesCount: 0,
    myStatus: 'None',
    newestLikes: [],
  },
});
